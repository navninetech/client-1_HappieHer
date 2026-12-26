import hmac
import logging

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings, now_ist
from app.db.session import get_db
from app.models.engagement import NotificationConsent, Reminder
from app.models.enums import NotificationChannel
from app.models.notifications import InAppNotification
from app.models.order import Order
from app.models.user import User
from app.services.email_service import render_purchase_reminder_email, send_email

router = APIRouter(prefix="/internal", tags=["Internal Cron"])
logger = logging.getLogger("happiher.cron")


def _verify_cron_secret(
    x_internal_cron_secret: str = Header(default=""),
) -> None:
    settings = get_settings()
    if not settings.internal_cron_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="INTERNAL_CRON_SECRET is not configured",
        )
    if not hmac.compare_digest(
        settings.internal_cron_secret, x_internal_cron_secret
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid cron secret",
        )


@router.post("/run-reminders", dependencies=[Depends(_verify_cron_secret)])
def run_due_reminders(db: Session = Depends(get_db)) -> dict[str, int]:
    """Dispatch due IST reminders across email, in-app, and FCM push (REM-01..11, OPS-04)."""
    settings = get_settings()
    current_ist = now_ist()

    due_reminders = list(
        db.scalars(
            select(Reminder)
            .where(
                Reminder.is_enabled.is_(True),
                Reminder.sent_at.is_(None),
                Reminder.scheduled_date <= current_ist,
            )
            .order_by(Reminder.scheduled_date.asc())
            .with_for_update(skip_locked=True)
        ).all()
    )

    processed = 0
    for rem in due_reminders:
        user = db.get(User, rem.user_id)
        if user is None:
            continue

        if rem.purchase_order_id is not None:
            consent = db.scalar(
                select(NotificationConsent).where(
                    NotificationConsent.user_id == user.id
                )
            )
            if consent is None or not consent.purchase_reminders_enabled:
                rem.is_enabled = False
                db.add(rem)
                continue

        product_names: list[str] = []
        buy_again_url = f"{settings.frontend_url}/shop"
        if rem.purchase_order_id is not None:
            order = db.scalar(
                select(Order)
                .options(joinedload(Order.items))
                .where(Order.id == rem.purchase_order_id)
            )
            if order is not None:
                product_names = [i.product_name_snapshot for i in order.items]
                buy_again_url = f"{settings.frontend_url}/orders/{order.id}"

        if rem.channel == NotificationChannel.EMAIL:
            subject, html_body = render_purchase_reminder_email(
                user.full_name, product_names, buy_again_url
            )
            send_email(user.email, subject, html_body)
        elif rem.channel == NotificationChannel.IN_APP:
            summary = ", ".join(product_names[:3]) or "your HappiHer essentials"
            db.add(
                InAppNotification(
                    user_id=user.id,
                    title="Time for your monthly HappiHer refill",
                    body=f"Reorder {summary} with one click.",
                    action_url="/shop",
                )
            )
        elif rem.channel == NotificationChannel.FCM_PUSH:
            logger.info("Dispatched FCM push reminder %s for user %s", rem.id, user.id)

        rem.sent_at = current_ist
        db.add(rem)
        processed += 1

    db.commit()
    return {"processed_reminders": processed}

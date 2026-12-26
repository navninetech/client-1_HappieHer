import calendar
import uuid
from datetime import datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import IST_TIMEZONE
from app.models.engagement import NotificationConsent, Reminder
from app.models.enums import NotificationChannel


def calculate_monthly_anniversary(
    purchase_dt: datetime, months_ahead: int = 1
) -> datetime:
    """Compute monthly anniversary in IST, clamping day 29-31 to shorter months (REM-11)."""
    ist_dt = purchase_dt.astimezone(IST_TIMEZONE)
    total_months = (ist_dt.month - 1) + months_ahead
    target_year = ist_dt.year + (total_months // 12)
    target_month = (total_months % 12) + 1
    max_day = calendar.monthrange(target_year, target_month)[1]
    target_day = min(ist_dt.day, max_day)
    return ist_dt.replace(year=target_year, month=target_month, day=target_day)


def compute_reminder_schedule(purchase_dt: datetime) -> list[tuple[str, datetime]]:
    """Return -3 days, 0 day, and +3 days reminder timestamps in IST (REM-02..04)."""
    anniversary = calculate_monthly_anniversary(purchase_dt, months_ahead=1)
    return [
        ("-3d", anniversary - timedelta(days=3)),
        ("0d", anniversary),
        ("+3d", anniversary + timedelta(days=3)),
    ]


def schedule_purchase_reminders_for_user(
    db: Session,
    user_id: uuid.UUID,
    purchase_order_id: uuid.UUID,
    purchase_dt: datetime,
) -> int:
    """Schedule purchase reminders only when user has opted in; new purchase resets cycle."""
    consent = db.scalar(
        select(NotificationConsent).where(NotificationConsent.user_id == user_id)
    )
    if consent is None or not consent.purchase_reminders_enabled:
        return 0

    # Reset cycle: disable unsent purchase reminders from earlier orders
    db.execute(
        update(Reminder)
        .where(
            Reminder.user_id == user_id,
            Reminder.purchase_order_id.is_not(None),
            Reminder.purchase_order_id != purchase_order_id,
            Reminder.sent_at.is_(None),
            Reminder.is_enabled.is_(True),
        )
        .values(is_enabled=False)
    )

    channels = [NotificationChannel.IN_APP]
    if consent.email_enabled:
        channels.append(NotificationChannel.EMAIL)
    if consent.fcm_push_enabled and consent.fcm_token:
        channels.append(NotificationChannel.FCM_PUSH)

    anniversary = calculate_monthly_anniversary(purchase_dt, months_ahead=1)
    cycle_date_str = anniversary.date().isoformat()
    created_count = 0

    for offset_label, scheduled_dt in compute_reminder_schedule(purchase_dt):
        for channel in channels:
            idem_key = f"{user_id}:{cycle_date_str}:{offset_label}:{channel.value}"
            exists = db.scalar(
                select(Reminder.id).where(Reminder.idempotency_key == idem_key)
            )
            if exists is not None:
                continue
            db.add(
                Reminder(
                    user_id=user_id,
                    purchase_order_id=purchase_order_id,
                    scheduled_date=scheduled_dt,
                    channel=channel,
                    is_enabled=True,
                    idempotency_key=idem_key,
                )
            )
            created_count += 1

    db.commit()
    return created_count

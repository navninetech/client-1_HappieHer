import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import IST_TIMEZONE
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.engagement import AuditLog, NotificationConsent, Reminder
from app.models.enums import NotificationChannel, OrderStatus
from app.models.notifications import (
    DataDeletionRequest,
    GoogleCalendarToken,
    InAppNotification,
)
from app.models.order import Order
from app.models.user import User
from app.schemas.notifications import (
    DpdpaDeletionRequestIn,
    DpdpaDeletionRequestOut,
    NotificationConsentOut,
    NotificationConsentUpdate,
    PreferencesOverviewOut,
    ReminderCreate,
    ReminderOut,
    ReminderUpdate,
)
from app.services.calendar_sync import (
    create_calendar_event,
    decrypt_token,
    delete_calendar_event,
    update_calendar_event,
)
from app.services.reminder_service import schedule_purchase_reminders_for_user

router = APIRouter(prefix="/notifications", tags=["Notifications & Preferences"])


def _get_or_create_consent(db: Session, user_id: uuid.UUID) -> NotificationConsent:
    consent = db.scalar(
        select(NotificationConsent).where(NotificationConsent.user_id == user_id)
    )
    if consent is None:
        consent = NotificationConsent(user_id=user_id)
        db.add(consent)
        db.commit()
        db.refresh(consent)
    return consent


@router.get("/preferences", response_model=PreferencesOverviewOut)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PreferencesOverviewOut:
    consent = _get_or_create_consent(db, current_user.id)
    cal_token = db.scalar(
        select(GoogleCalendarToken.id).where(
            GoogleCalendarToken.user_id == current_user.id
        )
    )
    in_app = list(
        db.scalars(
            select(InAppNotification)
            .where(InAppNotification.user_id == current_user.id)
            .order_by(InAppNotification.created_at.desc())
            .limit(20)
        ).all()
    )
    reminders = list(
        db.scalars(
            select(Reminder)
            .where(Reminder.user_id == current_user.id)
            .order_by(Reminder.scheduled_date.asc())
        ).all()
    )
    return PreferencesOverviewOut(
        consent=NotificationConsentOut.model_validate(consent),
        google_calendar_connected=cal_token is not None,
        in_app_notifications=in_app,
        reminders=reminders,
    )


@router.patch("/preferences", response_model=NotificationConsentOut)
def update_preferences(
    payload: NotificationConsentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationConsent:
    consent = _get_or_create_consent(db, current_user.id)
    updates = payload.model_dump(exclude_unset=True)
    was_enabled = consent.purchase_reminders_enabled

    for field, val in updates.items():
        setattr(consent, field, val)
    db.add(consent)
    db.commit()
    db.refresh(consent)

    # Schedule IST reminders when user explicitly opts in
    if not was_enabled and consent.purchase_reminders_enabled:
        latest_order = db.scalar(
            select(Order)
            .where(
                Order.user_id == current_user.id,
                Order.status != OrderStatus.CANCELLED,
            )
            .order_by(Order.created_at.desc())
            .limit(1)
        )
        if latest_order is not None:
            schedule_purchase_reminders_for_user(
                db, current_user.id, latest_order.id, latest_order.created_at
            )

    return consent


@router.post(
    "/reminders", response_model=ReminderOut, status_code=status.HTTP_201_CREATED
)
def create_personal_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Reminder:
    scheduled_ist = payload.scheduled_date.astimezone(IST_TIMEZONE)
    google_event_id: str | None = None

    if payload.sync_to_google_calendar:
        cal_token = db.scalar(
            select(GoogleCalendarToken).where(
                GoogleCalendarToken.user_id == current_user.id
            )
        )
        if cal_token is not None:
            access_token = decrypt_token(cal_token.encrypted_access_token)
            google_event_id = create_calendar_event(
                access_token, f"HappiHer: {payload.title}", scheduled_ist
            )

    reminder = Reminder(
        user_id=current_user.id,
        purchase_order_id=None,
        scheduled_date=scheduled_ist,
        channel=(
            NotificationChannel.GOOGLE_CALENDAR
            if google_event_id
            else NotificationChannel.IN_APP
        ),
        is_enabled=True,
        idempotency_key=f"personal:{current_user.id}:{uuid.uuid4()}",
        google_event_id=google_event_id,
    )
    db.add(reminder)
    db.commit()
    db.refresh(reminder)
    return reminder


@router.patch("/reminders/{reminder_id}", response_model=ReminderOut)
def update_personal_reminder(
    reminder_id: uuid.UUID,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Reminder:
    reminder = db.get(Reminder, reminder_id)
    if reminder is None or reminder.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found"
        )

    if payload.scheduled_date is not None:
        reminder.scheduled_date = payload.scheduled_date.astimezone(IST_TIMEZONE)
    if payload.is_enabled is not None:
        reminder.is_enabled = payload.is_enabled

    if reminder.google_event_id:
        cal_token = db.scalar(
            select(GoogleCalendarToken).where(
                GoogleCalendarToken.user_id == current_user.id
            )
        )
        if cal_token is not None:
            access_token = decrypt_token(cal_token.encrypted_access_token)
            update_calendar_event(
                access_token,
                reminder.google_event_id,
                f"HappiHer: {payload.title or 'Care Reminder'}",
                reminder.scheduled_date,
            )

    db.add(reminder)
    db.commit()
    db.refresh(reminder)
    return reminder


@router.delete("/reminders/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_personal_reminder(
    reminder_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    reminder = db.get(Reminder, reminder_id)
    if reminder is None or reminder.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found"
        )

    if reminder.google_event_id:
        cal_token = db.scalar(
            select(GoogleCalendarToken).where(
                GoogleCalendarToken.user_id == current_user.id
            )
        )
        if cal_token is not None:
            access_token = decrypt_token(cal_token.encrypted_access_token)
            delete_calendar_event(access_token, reminder.google_event_id)

    db.delete(reminder)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/in-app/{notification_id}/read")
def mark_notification_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    notif = db.get(InAppNotification, notification_id)
    if notif is None or notif.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found"
        )
    notif.is_read = True
    db.add(notif)
    db.commit()
    return {"is_read": True}


@router.post(
    "/dpdpa-deletion-request",
    response_model=DpdpaDeletionRequestOut,
    status_code=status.HTTP_201_CREATED,
)
def request_dpdpa_deletion(
    payload: DpdpaDeletionRequestIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DataDeletionRequest:
    req = DataDeletionRequest(
        user_id=current_user.id,
        reason=payload.reason,
        status="pending",
    )
    db.add(req)
    db.flush()
    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="dpdpa_deletion_requested",
            target_entity="user",
            target_id=str(current_user.id),
            summary="User submitted DPDPA 2023 personal data deletion request",
        )
    )
    db.commit()
    db.refresh(req)
    return req

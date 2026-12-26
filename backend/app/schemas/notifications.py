import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import NotificationChannel


class NotificationConsentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    purchase_reminders_enabled: bool
    email_enabled: bool
    fcm_push_enabled: bool
    google_calendar_enabled: bool
    fcm_token: str | None = None
    updated_at: datetime


class NotificationConsentUpdate(BaseModel):
    purchase_reminders_enabled: bool | None = None
    email_enabled: bool | None = None
    fcm_push_enabled: bool | None = None
    google_calendar_enabled: bool | None = None
    fcm_token: str | None = Field(default=None, max_length=500)


class InAppNotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    body: str
    action_url: str | None = None
    is_read: bool
    created_at: datetime


class ReminderCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    scheduled_date: datetime
    sync_to_google_calendar: bool = True


class ReminderUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=120)
    scheduled_date: datetime | None = None
    is_enabled: bool | None = None


class ReminderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    purchase_order_id: uuid.UUID | None = None
    scheduled_date: datetime
    channel: NotificationChannel
    is_enabled: bool
    sent_at: datetime | None = None
    google_event_id: str | None = None
    created_at: datetime


class PreferencesOverviewOut(BaseModel):
    consent: NotificationConsentOut
    google_calendar_connected: bool
    in_app_notifications: list[InAppNotificationOut]
    reminders: list[ReminderOut]


class DpdpaDeletionRequestIn(BaseModel):
    reason: str | None = Field(default=None, max_length=500)


class DpdpaDeletionRequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: str
    created_at: datetime

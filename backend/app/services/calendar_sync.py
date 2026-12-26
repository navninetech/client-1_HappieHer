import logging
from datetime import datetime, timedelta

import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, status

from app.core.config import IST_TIMEZONE, get_settings

logger = logging.getLogger("happiher.calendar")

GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events"


def _get_fernet() -> Fernet:
    settings = get_settings()
    if not settings.token_encryption_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="TOKEN_ENCRYPTION_KEY is not configured",
        )
    return Fernet(settings.token_encryption_key.encode("utf-8"))


def encrypt_token(raw_token: str) -> str:
    return _get_fernet().encrypt(raw_token.encode("utf-8")).decode("utf-8")


def decrypt_token(encrypted_token: str) -> str:
    try:
        return _get_fernet().decrypt(encrypted_token.encode("utf-8")).decode("utf-8")
    except InvalidToken as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Stored calendar token could not be decrypted",
        ) from exc


def create_calendar_event(
    access_token: str, summary: str, start_ist: datetime
) -> str | None:
    """One-way sync (HappiHer -> Google Calendar): create an event in IST."""
    ist_start = start_ist.astimezone(IST_TIMEZONE)
    ist_end = ist_start + timedelta(minutes=30)
    payload = {
        "summary": summary,
        "description": "HappiHer Personal Wellness & Care Reminder",
        "start": {"dateTime": ist_start.isoformat(), "timeZone": "Asia/Kolkata"},
        "end": {"dateTime": ist_end.isoformat(), "timeZone": "Asia/Kolkata"},
    }
    try:
        res = httpx.post(
            "https://www.googleapis.com/calendar/v3/calendars/primary/events",
            headers={"Authorization": f"Bearer {access_token}"},
            json=payload,
            timeout=10.0,
        )
        res.raise_for_status()
        return str(res.json().get("id"))
    except Exception as exc:  # noqa: BLE001
        logger.error("Google Calendar create event failed: %s", exc)
        return None


def update_calendar_event(
    access_token: str, event_id: str, summary: str, start_ist: datetime
) -> None:
    ist_start = start_ist.astimezone(IST_TIMEZONE)
    ist_end = ist_start + timedelta(minutes=30)
    payload = {
        "summary": summary,
        "start": {"dateTime": ist_start.isoformat(), "timeZone": "Asia/Kolkata"},
        "end": {"dateTime": ist_end.isoformat(), "timeZone": "Asia/Kolkata"},
    }
    try:
        res = httpx.patch(
            f"https://www.googleapis.com/calendar/v3/calendars/primary/events/{event_id}",
            headers={"Authorization": f"Bearer {access_token}"},
            json=payload,
            timeout=10.0,
        )
        res.raise_for_status()
    except Exception as exc:  # noqa: BLE001
        logger.error("Google Calendar update event failed: %s", exc)


def delete_calendar_event(access_token: str, event_id: str) -> None:
    try:
        res = httpx.delete(
            f"https://www.googleapis.com/calendar/v3/calendars/primary/events/{event_id}",
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10.0,
        )
        if res.status_code not in (200, 204, 404, 410):
            res.raise_for_status()
    except Exception as exc:  # noqa: BLE001
        logger.error("Google Calendar delete event failed: %s", exc)


def revoke_google_token(token: str) -> None:
    try:
        httpx.post(
            "https://oauth2.googleapis.com/revoke",
            params={"token": token},
            timeout=10.0,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("Google token revocation warning: %s", exc)

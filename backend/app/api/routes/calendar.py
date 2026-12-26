import uuid
from datetime import timedelta
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings, now_ist
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.engagement import NotificationConsent
from app.models.notifications import GoogleCalendarToken
from app.models.user import User
from app.services.calendar_sync import (
    GOOGLE_CALENDAR_SCOPE,
    decrypt_token,
    encrypt_token,
    revoke_google_token,
)

router = APIRouter(prefix="/calendar", tags=["Google Calendar Sync"])


@router.get("/auth-url")
def get_google_calendar_auth_url(
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    settings = get_settings()
    if not settings.google_client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GOOGLE_CLIENT_ID is not configured",
        )
    params = urlencode(
        {
            "client_id": settings.google_client_id,
            "redirect_uri": settings.google_redirect_uri,
            "response_type": "code",
            "scope": GOOGLE_CALENDAR_SCOPE,
            "access_type": "offline",
            "prompt": "consent",
            "state": str(current_user.id),
        }
    )
    return {"auth_url": f"https://accounts.google.com/o/oauth2/v2/auth?{params}"}


@router.get("/oauth/callback")
def google_calendar_oauth_callback(
    code: str = Query(...),
    state: str = Query(...),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    settings = get_settings()
    if not settings.google_client_id or not settings.google_client_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth credentials are not configured",
        )

    try:
        user_id = uuid.UUID(state)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OAuth state"
        ) from exc

    try:
        res = httpx.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": settings.google_redirect_uri,
                "grant_type": "authorization_code",
            },
            timeout=15.0,
        )
        res.raise_for_status()
        token_data = res.json()
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to exchange Google OAuth authorization code",
        ) from exc

    access_token = token_data.get("access_token")
    refresh_token = token_data.get("refresh_token")
    expires_in = int(token_data.get("expires_in", 3600))
    if not access_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google OAuth response missing access_token",
        )

    existing = db.scalar(
        select(GoogleCalendarToken).where(GoogleCalendarToken.user_id == user_id)
    )
    if existing is None:
        existing = GoogleCalendarToken(
            user_id=user_id,
            encrypted_access_token=encrypt_token(access_token),
            encrypted_refresh_token=(
                encrypt_token(refresh_token) if refresh_token else None
            ),
            expires_at=now_ist() + timedelta(seconds=expires_in),
            scope=GOOGLE_CALENDAR_SCOPE,
        )
    else:
        existing.encrypted_access_token = encrypt_token(access_token)
        if refresh_token:
            existing.encrypted_refresh_token = encrypt_token(refresh_token)
        existing.expires_at = now_ist() + timedelta(seconds=expires_in)

    consent = db.scalar(
        select(NotificationConsent).where(NotificationConsent.user_id == user_id)
    )
    if consent is None:
        consent = NotificationConsent(user_id=user_id, google_calendar_enabled=True)
    else:
        consent.google_calendar_enabled = True

    db.add(existing)
    db.add(consent)
    db.commit()
    return {"status": "connected"}


@router.post("/disconnect")
def disconnect_google_calendar(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    cal_token = db.scalar(
        select(GoogleCalendarToken).where(
            GoogleCalendarToken.user_id == current_user.id
        )
    )
    if cal_token is not None:
        raw_token = decrypt_token(
            cal_token.encrypted_refresh_token or cal_token.encrypted_access_token
        )
        revoke_google_token(raw_token)
        db.delete(cal_token)

    consent = db.scalar(
        select(NotificationConsent).where(
            NotificationConsent.user_id == current_user.id
        )
    )
    if consent is not None:
        consent.google_calendar_enabled = False
        db.add(consent)

    db.commit()
    return {"status": "disconnected"}

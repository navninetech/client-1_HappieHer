import uuid
from functools import lru_cache
from typing import Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache
def _get_jwks_client(supabase_url: str) -> PyJWKClient:
    jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    return PyJWKClient(jwks_url)


def decode_supabase_jwt(token: str) -> dict[str, Any]:
    """Verify and decode a Supabase Auth JWT using JWKS or SUPABASE_JWT_SECRET."""
    settings = get_settings()

    try:
        unverified_header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token header",
        ) from exc

    alg = unverified_header.get("alg", "HS256")
    decode_options = {"verify_aud": False}

    try:
        if alg.startswith("HS"):
            if not settings.supabase_jwt_secret:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="SUPABASE_JWT_SECRET is not configured",
                )
            return jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=[alg],
                options=decode_options,
            )

        if not settings.supabase_url:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="SUPABASE_URL is not configured",
            )
        jwks_client = _get_jwks_client(settings.supabase_url)
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=[alg],
            options=decode_options,
        )
    except HTTPException:
        raise
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired",
        ) from exc
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate authentication credentials",
        ) from exc


def _extract_role(payload: dict[str, Any]) -> UserRole:
    app_metadata = payload.get("app_metadata") or {}
    raw_role = app_metadata.get("role") or UserRole.CUSTOMER.value
    try:
        return UserRole(raw_role)
    except ValueError:
        return UserRole.CUSTOMER


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Verify Supabase JWT, extract user_id & role, and return the User record."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
        )

    payload = decode_supabase_jwt(credentials.credentials)
    sub = payload.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject (user_id)",
        )

    try:
        user_id = uuid.UUID(sub)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user_id in token",
        ) from exc

    token_role = _extract_role(payload)
    user = db.get(User, user_id)

    if user is None:
        email = payload.get("email")
        if not email:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing email for user provisioning",
            )
        user_metadata = payload.get("user_metadata") or {}
        full_name = user_metadata.get("full_name") or email.split("@")[0]
        user = User(
            id=user_id,
            full_name=full_name,
            email=email,
            role=token_role,
            is_verified=bool(payload.get("email_confirmed_at")),
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    return user


def require_role(*allowed_roles: UserRole):
    """Enforce RBAC on protected routes."""

    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return role_checker


require_admin = require_role(UserRole.ADMIN)
require_customer = require_role(UserRole.CUSTOMER, UserRole.ADMIN)


def require_verified_customer(
    current_user: User = Depends(require_customer),
) -> User:
    """Guest Guard (OPS-03): Require logged-in, email-verified user before checkout."""
    if not current_user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email verification is required before checkout and payment",
        )
    return current_user

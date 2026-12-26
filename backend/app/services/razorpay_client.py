import hashlib
import hmac
from decimal import Decimal, ROUND_HALF_UP

import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings


def to_paise(amount_inr: Decimal) -> int:
    """Convert an INR Decimal amount to integer paise."""
    return int((amount_inr * Decimal("100")).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def create_razorpay_order(amount_inr: Decimal, receipt: str) -> str:
    """Create a Razorpay order via REST API using server-side INR amount."""
    settings = get_settings()
    if not settings.razorpay_key_id or not settings.razorpay_key_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay credentials are not configured on the server",
        )

    payload = {
        "amount": to_paise(amount_inr),
        "currency": "INR",
        "receipt": receipt,
        "payment_capture": 1,
    }
    try:
        response = httpx.post(
            "https://api.razorpay.com/v1/orders",
            auth=(settings.razorpay_key_id, settings.razorpay_key_secret),
            json=payload,
            timeout=15.0,
        )
        response.raise_for_status()
        data = response.json()
        return str(data["id"])
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to create Razorpay payment order",
        ) from exc


def verify_payment_signature(
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
) -> bool:
    """Cryptographically verify Razorpay checkout signature using HMAC-SHA256."""
    settings = get_settings()
    if not settings.razorpay_key_secret:
        return False
    message = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
    expected = hmac.new(
        settings.razorpay_key_secret.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, razorpay_signature)


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    """Verify Razorpay X-Razorpay-Signature webhook header."""
    settings = get_settings()
    if not settings.razorpay_webhook_secret or not signature:
        return False
    expected = hmac.new(
        settings.razorpay_webhook_secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)

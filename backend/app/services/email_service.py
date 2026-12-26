import html
import logging
from decimal import Decimal

import httpx

from app.core.config import get_settings

logger = logging.getLogger("happiher.email")


def _wrap_html(title: str, body_html: str) -> str:
    safe_title = html.escape(title)
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>{safe_title}</title></head>
<body style="margin:0;padding:0;background-color:#F3EFF8;font-family:Arial,sans-serif;color:#2B2D42;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #e6d5df;">
          <tr>
            <td style="background:#24344D;padding:20px 28px;color:#FFFFFF;">
              <span style="font-size:20px;font-weight:bold;color:#FFFFFF;">Happi<span style="color:#C86B85;">Her</span></span>
              <span style="display:block;font-size:12px;color:#F3EFF8;margin-top:4px;">Your Cycle. Your Comfort. Your Happiness.</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h2 style="margin:0 0 14px;color:#24344D;font-size:20px;">{safe_title}</h2>
              {body_html}
            </td>
          </tr>
          <tr>
            <td style="background:#F3EFF8;padding:16px 28px;font-size:12px;color:#24344D;text-align:center;">
              HappiHer Care &bull; care@happiher.in &bull; All prices in INR (&#8377;) &bull; IST (Asia/Kolkata)
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def render_welcome_email(full_name: str) -> tuple[str, str]:
    name = html.escape(full_name)
    body = (
        f"<p>Hi {name},</p>"
        "<p>Welcome to <strong>HappiHer</strong>! Explore organic sanitary pads, curated period-care kits, "
        "comfort chocolates, and customizable care boxes with flexible <strong>Partial COD (50/50)</strong>.</p>"
    )
    return "Welcome to HappiHer", _wrap_html("Welcome to HappiHer", body)


def render_verification_email(full_name: str, verify_url: str) -> tuple[str, str]:
    name = html.escape(full_name)
    url = html.escape(verify_url)
    body = (
        f"<p>Hi {name},</p>"
        "<p>Please verify your email address to activate checkout and account features:</p>"
        f'<p><a href="{url}" style="display:inline-block;background:#C86B85;color:#FFFFFF;padding:10px 20px;border-radius:999px;text-decoration:none;font-weight:bold;">Verify Email</a></p>'
    )
    return "Verify your HappiHer email", _wrap_html("Verify Your Email", body)


def render_password_reset_email(reset_url: str) -> tuple[str, str]:
    url = html.escape(reset_url)
    body = (
        "<p>We received a request to reset your HappiHer password.</p>"
        f'<p><a href="{url}" style="display:inline-block;background:#24344D;color:#FFFFFF;padding:10px 20px;border-radius:999px;text-decoration:none;font-weight:bold;">Reset Password</a></p>'
        "<p style='font-size:12px;color:#666;'>If you did not request this, you can safely ignore this email.</p>"
    )
    return "Reset your HappiHer password", _wrap_html("Password Reset", body)


def render_order_confirmation_email(
    order_number: str,
    items: list[dict],
    total: Decimal,
    is_partial_cod: bool,
    advance_paid: Decimal,
    balance_due: Decimal,
) -> tuple[str, str]:
    rows = "".join(
        f"<tr><td style='padding:6px 0;'>{html.escape(str(i['name']))} &times; {int(i['qty'])}</td>"
        f"<td align='right' style='padding:6px 0;'>&#8377;{html.escape(str(i['line_total']))}</td></tr>"
        for i in items
    )
    cod_note = (
        f"<p style='background:#F3EFF8;padding:10px 14px;border-radius:8px;'>"
        f"<strong>Partial COD (50/50):</strong> Advance Paid &#8377;{advance_paid} &bull; "
        f"<strong>Balance Due on Delivery: &#8377;{balance_due}</strong></p>"
        if is_partial_cod
        else f"<p><strong>Paid Online:</strong> &#8377;{advance_paid}</p>"
    )
    body = (
        f"<p>Thank you for your order <strong>{html.escape(order_number)}</strong>.</p>"
        f"<table width='100%' style='border-collapse:collapse;border-top:1px solid #eee;border-bottom:1px solid #eee;'>{rows}</table>"
        f"<p style='font-size:16px;'><strong>Total: &#8377;{total}</strong></p>"
        f"{cod_note}"
    )
    return f"HappiHer Order Confirmed: {order_number}", _wrap_html("Order Confirmation", body)


def render_payment_confirmation_email(order_number: str, amount: Decimal) -> tuple[str, str]:
    body = (
        f"<p>Your payment of <strong>&#8377;{amount}</strong> for order "
        f"<strong>{html.escape(order_number)}</strong> has been confirmed.</p>"
    )
    return f"Payment Confirmed: {order_number}", _wrap_html("Payment Confirmation", body)


def render_shipping_update_email(
    order_number: str, status: str, tracking_number: str | None = None
) -> tuple[str, str]:
    tracking = (
        f"<p>Tracking Number: <strong>{html.escape(tracking_number)}</strong></p>"
        if tracking_number
        else ""
    )
    body = (
        f"<p>Your order <strong>{html.escape(order_number)}</strong> is now "
        f"<strong>{html.escape(status)}</strong>.</p>{tracking}"
    )
    return f"Order Update ({status}): {order_number}", _wrap_html("Shipping & Delivery Update", body)


def render_purchase_reminder_email(
    full_name: str, product_names: list[str], buy_again_url: str
) -> tuple[str, str]:
    name = html.escape(full_name)
    items_html = "".join(f"<li>{html.escape(p)}</li>" for p in product_names) or "<li>Your HappiHer Essentials</li>"
    url = html.escape(buy_again_url)
    body = (
        f"<p>Hi {name},</p>"
        "<p>Just a gentle reminder from HappiHer—your monthly comfort essentials may be due for a refill:</p>"
        f"<ul>{items_html}</ul>"
        f'<p><a href="{url}" style="display:inline-block;background:#C86B85;color:#FFFFFF;padding:10px 22px;border-radius:999px;text-decoration:none;font-weight:bold;">Buy Again</a></p>'
    )
    return "Your HappiHer Monthly Care Reminder", _wrap_html("Monthly Care Reminder", body)


def send_email(to_email: str, subject: str, html_body: str) -> bool:
    """Send email via Resend API. Logs failures without raising to the caller (EML-09)."""
    settings = get_settings()
    if not settings.resend_api_key:
        logger.warning("RESEND_API_KEY not configured; skipping email to %s (%s)", to_email, subject)
        return False

    try:
        response = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.resend_api_key}"},
            json={
                "from": settings.resend_from_email,
                "to": [to_email],
                "subject": subject,
                "html": html_body,
            },
            timeout=10.0,
        )
        response.raise_for_status()
        return True
    except Exception as exc:  # noqa: BLE001
        logger.error("Failed to send email to %s (%s): %s", to_email, subject, exc)
        return False

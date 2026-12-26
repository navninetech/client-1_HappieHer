from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.security import require_verified_customer
from app.db.session import get_db
from app.models.enums import OrderStatus, PaymentStatus
from app.models.order import Order, Payment
from app.models.user import User
from app.schemas.order import OrderOut, PaymentVerifyRequest
from app.services.razorpay_client import (
    verify_payment_signature,
    verify_webhook_signature,
)

router = APIRouter(prefix="/payments", tags=["Payments & Razorpay"])


@router.post("/verify", response_model=OrderOut)
def verify_razorpay_payment(
    payload: PaymentVerifyRequest,
    current_user: User = Depends(require_verified_customer),
    db: Session = Depends(get_db),
) -> Order:
    """Cryptographically verify Razorpay signature before moving order to Confirmed."""
    order = db.scalar(
        select(Order)
        .options(joinedload(Order.items), joinedload(Order.payments))
        .where(Order.id == payload.order_id)
        .with_for_update()
    )
    if order is None or order.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Order not found"
        )

    payment = next(
        (
            p
            for p in order.payments
            if p.razorpay_order_id == payload.razorpay_order_id
        ),
        None,
    )
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Matching payment record not found",
        )

    if not verify_payment_signature(
        payload.razorpay_order_id,
        payload.razorpay_payment_id,
        payload.razorpay_signature,
    ):
        payment.status = PaymentStatus.FAILED
        db.add(payment)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Razorpay payment signature",
        )

    payment.razorpay_payment_id = payload.razorpay_payment_id
    if payload.method:
        payment.method = payload.method

    if payment.is_partial_cod:
        payment.advance_paid = order.total - payment.balance_due
        payment.status = PaymentStatus.PARTIAL_PAID
    else:
        payment.advance_paid = order.total
        payment.balance_due = order.total - payment.advance_paid
        payment.status = PaymentStatus.CAPTURED

    if order.status == OrderStatus.PLACED:
        order.status = OrderStatus.CONFIRMED

    db.add(payment)
    db.add(order)
    db.commit()
    db.refresh(order)
    return order


@router.post("/webhook", status_code=status.HTTP_200_OK)
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str = Header(default=""),
    x_razorpay_event_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Verify X-Razorpay-Signature and process Razorpay webhook events idempotently."""
    raw_body = await request.body()
    if not verify_webhook_signature(raw_body, x_razorpay_signature):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid X-Razorpay-Signature",
        )

    payload = await request.json()
    event_id = x_razorpay_event_id or payload.get("event_id")
    if event_id:
        already_processed = db.scalar(
            select(Payment.id).where(Payment.webhook_event_id == str(event_id))
        )
        if already_processed is not None:
            return {"status": "already_processed"}

    event_type = payload.get("event", "")
    payment_entity = (
        payload.get("payload", {}).get("payment", {}).get("entity", {})
    )
    rzp_order_id = payment_entity.get("order_id")
    rzp_payment_id = payment_entity.get("id")
    method = payment_entity.get("method")

    if not rzp_order_id:
        return {"status": "ignored"}

    payment = db.scalar(
        select(Payment)
        .where(Payment.razorpay_order_id == rzp_order_id)
        .with_for_update()
    )
    if payment is None:
        return {"status": "payment_not_found"}

    order = db.scalar(
        select(Order).where(Order.id == payment.order_id).with_for_update()
    )

    if event_id:
        payment.webhook_event_id = str(event_id)
    if rzp_payment_id:
        payment.razorpay_payment_id = str(rzp_payment_id)
    if method and not payment.is_partial_cod:
        payment.method = str(method)

    if event_type == "payment.captured" and order is not None:
        if payment.is_partial_cod:
            payment.advance_paid = order.total - payment.balance_due
            payment.status = PaymentStatus.PARTIAL_PAID
        else:
            payment.advance_paid = order.total
            payment.balance_due = order.total - payment.advance_paid
            payment.status = PaymentStatus.CAPTURED
        if order.status == OrderStatus.PLACED:
            order.status = OrderStatus.CONFIRMED
        db.add(order)
    elif event_type == "payment.failed":
        if payment.status == PaymentStatus.PENDING:
            payment.status = PaymentStatus.FAILED

    db.add(payment)
    db.commit()
    return {"status": "processed"}

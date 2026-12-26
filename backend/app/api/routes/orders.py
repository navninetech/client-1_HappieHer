import secrets
import uuid
from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.routes.cart import get_or_create_cart
from app.core.config import get_settings, now_ist
from app.core.security import get_current_user, require_admin, require_verified_customer
from app.db.session import get_db
from app.models.catalog import Product
from app.models.commerce import Coupon
from app.models.engagement import AuditLog
from app.models.enums import OrderStatus, PaymentStatus, RefundStatus, UserRole
from app.models.order import Order, OrderItem, Payment, Refund
from app.models.user import Address, User
from app.schemas.commerce import CartItemCreate, CustomBoxComponentIn
from app.schemas.order import (
    CheckoutRequest,
    CheckoutResponse,
    OrderOut,
    RefundOut,
    RefundRequestIn,
)
from app.services.pricing import compute_cart_summary
from app.services.razorpay_client import create_razorpay_order, to_paise

router = APIRouter(prefix="/orders", tags=["Orders & Checkout"])

TWO_PLACES = Decimal("0.01")


def _q(amount: Decimal) -> Decimal:
    return amount.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _generate_order_number() -> str:
    stamp = now_ist().strftime("%Y%m%d")
    suffix = secrets.token_hex(2).upper()
    return f"HH-{stamp}-{suffix}"


def _collect_product_demands(items: list[CartItemCreate]) -> dict[uuid.UUID, int]:
    demands: dict[uuid.UUID, int] = {}
    for item in items:
        if item.is_custom_box:
            for comp in item.custom_box_components or []:
                demands[comp.product_id] = demands.get(comp.product_id, 0) + (
                    comp.quantity * item.quantity
                )
        elif item.product_id is not None:
            demands[item.product_id] = demands.get(item.product_id, 0) + item.quantity
    return demands


def _release_order_stock(db: Session, order: Order) -> None:
    """Lock involved products with SELECT ... FOR UPDATE and restore reserved stock."""
    demands: dict[uuid.UUID, int] = {}
    for item in order.items:
        if item.is_custom_box and item.custom_box_snapshot:
            for comp in item.custom_box_snapshot:
                pid = uuid.UUID(str(comp["product_id"]))
                demands[pid] = demands.get(pid, 0) + (int(comp["quantity"]) * item.quantity)
        elif item.product_id is not None:
            demands[item.product_id] = demands.get(item.product_id, 0) + item.quantity

    if not demands:
        return

    sorted_ids = sorted(demands.keys())
    products = list(
        db.scalars(
            select(Product)
            .where(Product.id.in_(sorted_ids))
            .order_by(Product.id.asc())
            .with_for_update()
        ).all()
    )
    for prod in products:
        prod.stock_count += demands.get(prod.id, 0)
        db.add(prod)


@router.post("/checkout", response_model=CheckoutResponse, status_code=status.HTTP_201_CREATED)
def checkout(
    payload: CheckoutRequest,
    current_user: User = Depends(require_verified_customer),
    db: Session = Depends(get_db),
) -> CheckoutResponse:
    """Atomic checkout (OPS-01, OPS-02, ORD-10) with SELECT ... FOR UPDATE row locking."""
    # 1. Resolve shipping address snapshot
    if payload.address_id is not None:
        addr = db.get(Address, payload.address_id)
        if addr is None or addr.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Address not found"
            )
        address_snapshot = {
            "full_name": addr.full_name,
            "phone": addr.phone,
            "line1": addr.line1,
            "line2": addr.line2,
            "city": addr.city,
            "state": addr.state,
            "pincode": addr.pincode,
        }
    elif payload.shipping_address is not None:
        address_snapshot = payload.shipping_address.model_dump()
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either address_id or shipping_address is required",
        )

    # 2. Resolve items (explicit payload or persisted DB cart)
    using_db_cart = payload.items is None
    cart = None
    if using_db_cart:
        cart = get_or_create_cart(db, current_user.id)
        if not cart.items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Your cart is empty"
            )
        checkout_items = [
            CartItemCreate(
                product_id=ci.product_id,
                is_custom_box=ci.is_custom_box,
                custom_box_components=(
                    [CustomBoxComponentIn(**c) for c in (ci.custom_box_components or [])]
                    if ci.is_custom_box
                    else None
                ),
                quantity=ci.quantity,
                gift_wrap=ci.gift_wrap,
                gift_message=ci.gift_message,
            )
            for ci in cart.items
        ]
        coupon_code = payload.coupon_code or cart.applied_coupon_code
    else:
        checkout_items = payload.items or []
        if not checkout_items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="No items provided"
            )
        coupon_code = payload.coupon_code

    demands = _collect_product_demands(checkout_items)
    if not demands:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="No valid products in order"
        )

    # 3. Lock product rows deterministically with SELECT ... FOR UPDATE & reserve stock
    sorted_ids = sorted(demands.keys())
    locked_products = list(
        db.scalars(
            select(Product)
            .where(Product.id.in_(sorted_ids))
            .order_by(Product.id.asc())
            .with_for_update()
        ).all()
    )
    prod_map = {p.id: p for p in locked_products}

    # Strict server-side calculation & stock check
    summary = compute_cart_summary(
        db,
        [(None, item) for item in checkout_items],
        coupon_code=coupon_code,
        strict_stock=True,
    )

    for pid, needed in demands.items():
        prod = prod_map.get(pid)
        if prod is None or not prod.is_active or prod.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product {pid} is unavailable",
            )
        if prod.stock_count < needed:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Insufficient stock for {prod.name}",
            )
        prod.stock_count -= needed
        db.add(prod)

    if summary.applied_coupon_code:
        coupon = db.scalar(
            select(Coupon)
            .where(Coupon.code == summary.applied_coupon_code)
            .with_for_update()
        )
        if coupon is not None:
            if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Coupon usage limit reached",
                )
            coupon.used_count += 1
            db.add(coupon)

    # 4. Create Order & immutable OrderItem snapshots
    order_number = _generate_order_number()
    order = Order(
        order_number=order_number,
        user_id=current_user.id,
        shipping_address_snapshot=address_snapshot,
        status=OrderStatus.PLACED,
        coupon_code=summary.applied_coupon_code,
        subtotal=summary.subtotal,
        discount=summary.discount,
        gift_wrap_charge=summary.gift_wrap_charge,
        delivery_fee=summary.delivery_fee,
        total=summary.total,
    )
    db.add(order)
    db.flush()

    for item_out in summary.items:
        gst_rate = Decimal("0.00")
        if not item_out.is_custom_box and item_out.product_id in prod_map:
            gst_rate = prod_map[item_out.product_id].gst_rate

        db.add(
            OrderItem(
                order_id=order.id,
                product_id=item_out.product_id,
                product_name_snapshot=item_out.name,
                unit_price_snapshot=item_out.unit_price,
                gst_rate_snapshot=gst_rate,
                quantity=item_out.quantity,
                is_custom_box=item_out.is_custom_box,
                custom_box_snapshot=(
                    [
                        {
                            "product_id": str(c.product_id),
                            "name": c.name,
                            "unit_price": str(c.unit_price),
                            "quantity": c.quantity,
                        }
                        for c in item_out.custom_box_components
                    ]
                    if item_out.is_custom_box
                    else None
                ),
                gift_wrap=item_out.gift_wrap,
                gift_message=item_out.gift_message,
                gift_wrap_charge_snapshot=item_out.gift_wrap_charge,
                line_total=item_out.line_subtotal,
            )
        )

    is_partial_cod = payload.payment_mode == "partial_cod"
    advance_amount = (
        summary.partial_cod_advance if is_partial_cod else summary.total
    )
    balance_due = (
        summary.partial_cod_balance if is_partial_cod else Decimal("0.00")
    )

    razorpay_order_id = create_razorpay_order(advance_amount, order_number)

    payment = Payment(
        order_id=order.id,
        razorpay_order_id=razorpay_order_id,
        method="partial_cod" if is_partial_cod else "online",
        is_partial_cod=is_partial_cod,
        advance_paid=Decimal("0.00"),
        balance_due=balance_due,
        status=PaymentStatus.PENDING,
    )
    db.add(payment)

    if using_db_cart and cart is not None:
        cart.items.clear()
        cart.applied_coupon_code = None
        db.add(cart)

    db.commit()
    db.refresh(order)

    settings = get_settings()
    return CheckoutResponse(
        order=OrderOut.model_validate(order),
        razorpay_key_id=settings.razorpay_key_id,
        razorpay_order_id=razorpay_order_id,
        amount_paise=to_paise(advance_amount),
        currency="INR",
        is_partial_cod=is_partial_cod,
        advance_amount=advance_amount,
        balance_due=balance_due,
    )


@router.get("", response_model=list[OrderOut])
def list_my_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Order]:
    stmt = (
        select(Order)
        .options(joinedload(Order.items), joinedload(Order.payments))
        .where(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
    )
    return list(db.scalars(stmt).unique().all())


@router.get("/{order_id}", response_model=OrderOut)
def get_order_detail(
    order_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Order:
    order = db.scalar(
        select(Order)
        .options(joinedload(Order.items), joinedload(Order.payments))
        .where(Order.id == order_id)
    )
    if order is None or (
        order.user_id != current_user.id and current_user.role != UserRole.ADMIN
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Order not found"
        )
    return order


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_order(
    order_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Order:
    order = db.scalar(
        select(Order)
        .options(joinedload(Order.items), joinedload(Order.payments))
        .where(Order.id == order_id)
        .with_for_update()
    )
    if order is None or (
        order.user_id != current_user.id and current_user.role != UserRole.ADMIN
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Order not found"
        )

    if order.status not in {OrderStatus.PLACED, OrderStatus.CONFIRMED}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Orders can only be cancelled prior to Packed status",
        )

    _release_order_stock(db, order)
    order.status = OrderStatus.CANCELLED
    db.add(order)
    db.commit()
    db.refresh(order)
    return order


@router.post(
    "/{order_id}/refund-request",
    response_model=RefundOut,
    status_code=status.HTTP_201_CREATED,
)
def request_order_refund(
    order_id: uuid.UUID,
    payload: RefundRequestIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Refund:
    order = db.scalar(
        select(Order)
        .options(joinedload(Order.payments))
        .where(Order.id == order_id)
    )
    if order is None or order.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Order not found"
        )

    paid_payment = next(
        (
            p
            for p in order.payments
            if p.status in {PaymentStatus.CAPTURED, PaymentStatus.PARTIAL_PAID}
        ),
        None,
    )
    if paid_payment is None or paid_payment.advance_paid <= Decimal("0.00"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No captured payment found for refund",
        )

    refund = Refund(
        payment_id=paid_payment.id,
        order_id=order.id,
        amount=paid_payment.advance_paid,
        reason=payload.reason,
        status=RefundStatus.REQUESTED,
    )
    db.add(refund)
    db.commit()
    db.refresh(refund)
    return refund


@router.post("/cleanup-expired")
def cleanup_expired_placed_orders(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    """Release reserved stock for Placed orders unpaid after 15 minutes (IST)."""
    cutoff = now_ist() - timedelta(minutes=15)
    expired_orders = list(
        db.scalars(
            select(Order)
            .options(joinedload(Order.items), joinedload(Order.payments))
            .where(Order.status == OrderStatus.PLACED, Order.created_at < cutoff)
            .with_for_update()
        )
        .unique()
        .all()
    )

    released_count = 0
    for order in expired_orders:
        has_paid = any(
            p.status in {PaymentStatus.CAPTURED, PaymentStatus.PARTIAL_PAID}
            for p in order.payments
        )
        if has_paid:
            continue
        _release_order_stock(db, order)
        order.status = OrderStatus.CANCELLED
        for p in order.payments:
            if p.status == PaymentStatus.PENDING:
                p.status = PaymentStatus.FAILED
                db.add(p)
        db.add(order)
        db.add(
            AuditLog(
                actor_id=admin_user.id,
                action="release_expired_order_stock",
                target_entity="order",
                target_id=str(order.id),
                summary=f"Released stock for unpaid order {order.order_number} (>15m)",
            )
        )
        released_count += 1

    db.commit()
    return {"released_orders": released_count}

from decimal import Decimal, ROUND_HALF_UP
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import now_ist
from app.models.catalog import Product
from app.models.commerce import Coupon
from app.models.enums import DiscountType
from app.models.settings import StoreSetting
from app.schemas.commerce import (
    CartItemCreate,
    CartItemOut,
    CartSummaryOut,
    CustomBoxComponentOut,
)

TWO_PLACES = Decimal("0.01")


def _q(amount: Decimal) -> Decimal:
    return amount.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def get_store_settings(db: Session) -> tuple[Decimal, Decimal, Decimal]:
    """Return (gift_wrap_fee, delivery_fee, free_delivery_threshold) in INR."""
    setting = db.scalar(select(StoreSetting).limit(1))
    if setting is None:
        return Decimal("49.00"), Decimal("49.00"), Decimal("999.00")
    return (
        _q(setting.gift_wrap_fee),
        _q(setting.delivery_fee),
        _q(setting.free_delivery_threshold),
    )


def validate_coupon(
    db: Session, code: str, subtotal: Decimal
) -> tuple[Coupon | None, str | None]:
    """Validate coupon code against expiry (IST), min cart value, and usage limit."""
    normalized = code.strip().upper()
    coupon = db.scalar(select(Coupon).where(Coupon.code == normalized))
    if coupon is None or not coupon.is_active:
        return None, "Invalid or inactive coupon code"

    if coupon.expires_at is not None and coupon.expires_at < now_ist():
        return None, "This coupon has expired"

    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return None, "This coupon has reached its usage limit"

    if subtotal < coupon.min_cart_value:
        return (
            None,
            f"Minimum cart value of ₹{coupon.min_cart_value} required for {coupon.code}",
        )

    return coupon, None


def compute_cart_summary(
    db: Session,
    raw_items: list[tuple[uuid.UUID | None, CartItemCreate]],
    coupon_code: str | None = None,
    strict_stock: bool = True,
) -> CartSummaryOut:
    """Compute itemized cart subtotal, discount, gift wrap, delivery, and total strictly in INR."""
    gift_wrap_unit_fee, base_delivery_fee, free_delivery_threshold = get_store_settings(db)

    summary_items: list[CartItemOut] = []
    subtotal = Decimal("0.00")
    total_gift_wrap_charge = Decimal("0.00")

    for item_id, item in raw_items:
        if item.is_custom_box:
            components_out: list[CustomBoxComponentOut] = []
            box_unit_price = Decimal("0.00")
            min_box_stock = 999999

            for comp in item.custom_box_components or []:
                prod = db.get(Product, comp.product_id)
                if prod is None or not prod.is_active or prod.deleted_at is not None:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"Product {comp.product_id} is unavailable",
                    )
                if not prod.is_customizable:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"{prod.name} is not eligible for Customize Your Box",
                    )
                needed = comp.quantity * item.quantity
                if strict_stock and needed > prod.stock_count:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Only {prod.stock_count} units of {prod.name} available in stock",
                    )
                comp_line = _q(prod.price * comp.quantity)
                box_unit_price += comp_line
                possible_boxes = prod.stock_count // comp.quantity if comp.quantity > 0 else 0
                min_box_stock = min(min_box_stock, possible_boxes)
                components_out.append(
                    CustomBoxComponentOut(
                        product_id=prod.id,
                        name=prod.name,
                        slug=prod.slug,
                        unit_price=_q(prod.price),
                        quantity=comp.quantity,
                        stock_count=prod.stock_count,
                        line_total=comp_line,
                    )
                )

            line_subtotal = _q(box_unit_price * item.quantity)
            item_gift_charge = gift_wrap_unit_fee if item.gift_wrap else Decimal("0.00")
            subtotal += line_subtotal
            total_gift_wrap_charge += item_gift_charge

            summary_items.append(
                CartItemOut(
                    id=item_id,
                    product_id=None,
                    name="Customized HappiHer Box",
                    slug=None,
                    image_url=None,
                    is_custom_box=True,
                    custom_box_components=components_out,
                    unit_price=_q(box_unit_price),
                    quantity=item.quantity,
                    stock_count=max(0, min_box_stock),
                    gift_wrap=item.gift_wrap,
                    gift_message=item.gift_message,
                    gift_wrap_charge=item_gift_charge,
                    line_subtotal=line_subtotal,
                )
            )
        else:
            prod = db.get(Product, item.product_id)
            if prod is None or not prod.is_active or prod.deleted_at is not None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Product not found or unavailable",
                )
            if strict_stock and item.quantity > prod.stock_count:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Only {prod.stock_count} units of {prod.name} available in stock",
                )

            unit_price = _q(prod.price)
            line_subtotal = _q(unit_price * item.quantity)
            item_gift_charge = gift_wrap_unit_fee if item.gift_wrap else Decimal("0.00")
            subtotal += line_subtotal
            total_gift_wrap_charge += item_gift_charge

            summary_items.append(
                CartItemOut(
                    id=item_id,
                    product_id=prod.id,
                    name=prod.name,
                    slug=prod.slug,
                    image_url=(prod.image_urls[0] if prod.image_urls else None),
                    is_custom_box=False,
                    custom_box_components=[],
                    unit_price=unit_price,
                    quantity=item.quantity,
                    stock_count=prod.stock_count,
                    gift_wrap=item.gift_wrap,
                    gift_message=item.gift_message,
                    gift_wrap_charge=item_gift_charge,
                    line_subtotal=line_subtotal,
                )
            )

    subtotal = _q(subtotal)
    total_gift_wrap_charge = _q(total_gift_wrap_charge)

    discount = Decimal("0.00")
    applied_coupon: str | None = None
    coupon_error: str | None = None

    if coupon_code and subtotal > Decimal("0.00"):
        coupon, err = validate_coupon(db, coupon_code, subtotal)
        if coupon is not None:
            applied_coupon = coupon.code
            if coupon.discount_type == DiscountType.PERCENTAGE:
                discount = _q(subtotal * (coupon.value / Decimal("100.00")))
            else:
                discount = _q(coupon.value)
            discount = min(discount, subtotal)
        else:
            coupon_error = err

    if subtotal == Decimal("0.00"):
        delivery_fee = Decimal("0.00")
    elif subtotal - discount >= free_delivery_threshold:
        delivery_fee = Decimal("0.00")
    else:
        delivery_fee = base_delivery_fee

    total = _q(max(Decimal("0.00"), subtotal - discount) + total_gift_wrap_charge + delivery_fee)
    partial_cod_advance = _q(total * Decimal("0.50"))
    partial_cod_balance = _q(total - partial_cod_advance)

    return CartSummaryOut(
        items=summary_items,
        subtotal=subtotal,
        discount=discount,
        gift_wrap_charge=total_gift_wrap_charge,
        delivery_fee=delivery_fee,
        total=total,
        partial_cod_advance=partial_cod_advance,
        partial_cod_balance=partial_cod_balance,
        applied_coupon_code=applied_coupon,
        coupon_error=coupon_error,
        gift_wrap_unit_fee=gift_wrap_unit_fee,
        free_delivery_threshold=free_delivery_threshold,
        currency="INR",
    )

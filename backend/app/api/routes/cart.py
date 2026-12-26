import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.commerce import Cart, CartItem
from app.models.user import User
from app.schemas.commerce import (
    CartItemCreate,
    CartItemUpdate,
    CartPreviewIn,
    CartSummaryOut,
    CouponApplyIn,
    CustomBoxComponentIn,
)
from app.services.pricing import compute_cart_summary, validate_coupon

router = APIRouter(prefix="/cart", tags=["Cart & Summary"])


def get_or_create_cart(db: Session, user_id: uuid.UUID) -> Cart:
    cart = db.scalar(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.user_id == user_id)
    )
    if cart is None:
        cart = Cart(user_id=user_id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
    return cart


def build_cart_summary(db: Session, cart: Cart) -> CartSummaryOut:
    raw_items: list[tuple[uuid.UUID | None, CartItemCreate]] = []
    for item in cart.items:
        components = (
            [CustomBoxComponentIn(**c) for c in (item.custom_box_components or [])]
            if item.is_custom_box
            else None
        )
        raw_items.append(
            (
                item.id,
                CartItemCreate(
                    product_id=item.product_id,
                    is_custom_box=item.is_custom_box,
                    custom_box_components=components,
                    quantity=item.quantity,
                    gift_wrap=item.gift_wrap,
                    gift_message=item.gift_message,
                ),
            )
        )
    return compute_cart_summary(
        db, raw_items, coupon_code=cart.applied_coupon_code, strict_stock=False
    )


@router.post("/summary", response_model=CartSummaryOut)
def preview_cart_summary(
    payload: CartPreviewIn,
    db: Session = Depends(get_db),
) -> CartSummaryOut:
    """Server-side Cart Summary endpoint computing INR totals strictly on the backend."""
    raw_items = [(None, item) for item in payload.items]
    return compute_cart_summary(
        db, raw_items, coupon_code=payload.coupon_code, strict_stock=True
    )


@router.get("", response_model=CartSummaryOut)
def get_my_cart(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartSummaryOut:
    cart = get_or_create_cart(db, current_user.id)
    return build_cart_summary(db, cart)


@router.post("/items", response_model=CartSummaryOut, status_code=status.HTTP_201_CREATED)
def add_item_to_cart(
    payload: CartItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartSummaryOut:
    cart = get_or_create_cart(db, current_user.id)

    # Validate stock & pricing via backend engine before persisting
    compute_cart_summary(db, [(None, payload)], strict_stock=True)

    if not payload.is_custom_box:
        existing = next(
            (
                i
                for i in cart.items
                if not i.is_custom_box and i.product_id == payload.product_id
            ),
            None,
        )
        if existing is not None:
            new_qty = existing.quantity + payload.quantity
            check = CartItemCreate(
                product_id=existing.product_id,
                quantity=new_qty,
                gift_wrap=payload.gift_wrap or existing.gift_wrap,
                gift_message=payload.gift_message or existing.gift_message,
            )
            compute_cart_summary(db, [(None, check)], strict_stock=True)
            existing.quantity = new_qty
            existing.gift_wrap = check.gift_wrap
            existing.gift_message = check.gift_message
            db.add(existing)
            db.commit()
            db.refresh(cart)
            return build_cart_summary(db, cart)

    new_item = CartItem(
        cart_id=cart.id,
        product_id=None if payload.is_custom_box else payload.product_id,
        is_custom_box=payload.is_custom_box,
        custom_box_components=(
            [
                {"product_id": str(c.product_id), "quantity": c.quantity}
                for c in (payload.custom_box_components or [])
            ]
            if payload.is_custom_box
            else None
        ),
        quantity=payload.quantity,
        gift_wrap=payload.gift_wrap,
        gift_message=payload.gift_message,
    )
    db.add(new_item)
    db.commit()
    db.refresh(cart)
    return build_cart_summary(db, cart)


@router.patch("/items/{item_id}", response_model=CartSummaryOut)
def update_cart_item(
    item_id: uuid.UUID,
    payload: CartItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartSummaryOut:
    cart = get_or_create_cart(db, current_user.id)
    item = db.get(CartItem, item_id)
    if item is None or item.cart_id != cart.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found"
        )

    updates = payload.model_dump(exclude_unset=True)
    if "quantity" in updates and updates["quantity"] is not None:
        item.quantity = updates["quantity"]
    if "gift_wrap" in updates and updates["gift_wrap"] is not None:
        item.gift_wrap = updates["gift_wrap"]
    if "gift_message" in updates:
        item.gift_message = updates["gift_message"]

    # Validate updated quantity against live stock
    components = (
        [CustomBoxComponentIn(**c) for c in (item.custom_box_components or [])]
        if item.is_custom_box
        else None
    )
    compute_cart_summary(
        db,
        [
            (
                item.id,
                CartItemCreate(
                    product_id=item.product_id,
                    is_custom_box=item.is_custom_box,
                    custom_box_components=components,
                    quantity=item.quantity,
                    gift_wrap=item.gift_wrap,
                    gift_message=item.gift_message,
                ),
            )
        ],
        strict_stock=True,
    )

    db.add(item)
    db.commit()
    db.refresh(cart)
    return build_cart_summary(db, cart)


@router.delete("/items/{item_id}", response_model=CartSummaryOut)
def remove_cart_item(
    item_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartSummaryOut:
    cart = get_or_create_cart(db, current_user.id)
    item = db.get(CartItem, item_id)
    if item is None or item.cart_id != cart.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found"
        )
    db.delete(item)
    db.commit()
    db.refresh(cart)
    return build_cart_summary(db, cart)


@router.post("/coupon", response_model=CartSummaryOut)
def apply_coupon(
    payload: CouponApplyIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartSummaryOut:
    cart = get_or_create_cart(db, current_user.id)
    current_summary = build_cart_summary(db, cart)
    coupon, err = validate_coupon(db, payload.code, current_summary.subtotal)
    if coupon is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=err or "Invalid coupon code",
        )
    cart.applied_coupon_code = coupon.code
    db.add(cart)
    db.commit()
    db.refresh(cart)
    return build_cart_summary(db, cart)


@router.delete("/coupon", response_model=CartSummaryOut)
def remove_coupon(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartSummaryOut:
    cart = get_or_create_cart(db, current_user.id)
    cart.applied_coupon_code = None
    db.add(cart)
    db.commit()
    db.refresh(cart)
    return build_cart_summary(db, cart)

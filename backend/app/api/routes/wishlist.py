import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.routes.cart import build_cart_summary, get_or_create_cart
from app.api.routes.catalog import _serialize_product
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.catalog import Product
from app.models.commerce import CartItem, Wishlist
from app.models.user import User
from app.schemas.commerce import CartItemCreate, CartSummaryOut, WishlistItemOut
from app.services.pricing import compute_cart_summary

router = APIRouter(prefix="/wishlist", tags=["Wishlist"])


@router.get("", response_model=list[WishlistItemOut])
def list_wishlist(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WishlistItemOut]:
    rows = db.execute(
        select(Wishlist, Product)
        .join(Product, Product.id == Wishlist.product_id)
        .options(joinedload(Product.category))
        .where(
            Wishlist.user_id == current_user.id,
            Product.is_active.is_(True),
            Product.deleted_at.is_(None),
        )
        .order_by(Wishlist.created_at.desc())
    ).all()

    return [
        WishlistItemOut(
            id=wish.id,
            product=_serialize_product(prod),
            created_at=wish.created_at,
        )
        for wish, prod in rows
    ]


@router.post("/{product_id}", response_model=WishlistItemOut, status_code=status.HTTP_201_CREATED)
def add_to_wishlist(
    product_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WishlistItemOut:
    prod = db.scalar(
        select(Product)
        .options(joinedload(Product.category))
        .where(
            Product.id == product_id,
            Product.is_active.is_(True),
            Product.deleted_at.is_(None),
        )
    )
    if prod is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Product not found"
        )

    existing = db.scalar(
        select(Wishlist).where(
            Wishlist.user_id == current_user.id,
            Wishlist.product_id == product_id,
        )
    )
    if existing is None:
        existing = Wishlist(user_id=current_user.id, product_id=product_id)
        db.add(existing)
        db.commit()
        db.refresh(existing)

    return WishlistItemOut(
        id=existing.id,
        product=_serialize_product(prod),
        created_at=existing.created_at,
    )


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_from_wishlist(
    product_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    existing = db.scalar(
        select(Wishlist).where(
            Wishlist.user_id == current_user.id,
            Wishlist.product_id == product_id,
        )
    )
    if existing is not None:
        db.delete(existing)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{product_id}/move-to-cart", response_model=CartSummaryOut)
def move_wishlist_to_cart(
    product_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartSummaryOut:
    existing_wish = db.scalar(
        select(Wishlist).where(
            Wishlist.user_id == current_user.id,
            Wishlist.product_id == product_id,
        )
    )
    if existing_wish is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found in wishlist",
        )

    # Validate stock before moving
    compute_cart_summary(
        db,
        [(None, CartItemCreate(product_id=product_id, quantity=1))],
        strict_stock=True,
    )

    cart = get_or_create_cart(db, current_user.id)
    existing_cart_item = next(
        (
            i
            for i in cart.items
            if not i.is_custom_box and i.product_id == product_id
        ),
        None,
    )
    if existing_cart_item is not None:
        new_qty = existing_cart_item.quantity + 1
        compute_cart_summary(
            db,
            [(None, CartItemCreate(product_id=product_id, quantity=new_qty))],
            strict_stock=True,
        )
        existing_cart_item.quantity = new_qty
        db.add(existing_cart_item)
    else:
        db.add(CartItem(cart_id=cart.id, product_id=product_id, quantity=1))

    db.delete(existing_wish)
    db.commit()
    db.refresh(cart)
    return build_cart_summary(db, cart)

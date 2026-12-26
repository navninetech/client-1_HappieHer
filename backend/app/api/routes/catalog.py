import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import bearer_scheme, decode_supabase_jwt, get_current_user
from app.db.session import get_db
from app.models.catalog import Category, Product
from app.models.engagement import Review
from app.models.enums import OrderStatus
from app.models.order import Order, OrderItem
from app.models.user import User
from app.schemas.catalog import (
    CategoryOut,
    ProductDetailOut,
    ProductOut,
    ReviewCreate,
    ReviewOut,
)

router = APIRouter(tags=["Catalog"])


def _get_optional_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> uuid.UUID | None:
    if credentials is None or not credentials.credentials:
        return None
    try:
        payload = decode_supabase_jwt(credentials.credentials)
        sub = payload.get("sub")
        return uuid.UUID(sub) if sub else None
    except (HTTPException, ValueError):
        return None


def _has_delivered_order(db: Session, user_id: uuid.UUID, product_id: uuid.UUID) -> uuid.UUID | None:
    stmt = (
        select(Order.id)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .where(
            Order.user_id == user_id,
            Order.status == OrderStatus.DELIVERED,
            OrderItem.product_id == product_id,
        )
        .limit(1)
    )
    return db.scalar(stmt)


def _serialize_product(
    product: Product,
    avg_rating: float = 0.0,
    review_count: int = 0,
) -> ProductOut:
    return ProductOut(
        id=product.id,
        category_id=product.category_id,
        category_name=product.category.name if product.category else "",
        category_slug=product.category.slug if product.category else "",
        name=product.name,
        slug=product.slug,
        description=product.description,
        image_urls=product.image_urls or [],
        mrp=product.mrp,
        price=product.price,
        gst_rate=product.gst_rate,
        stock_count=product.stock_count,
        is_customizable=product.is_customizable,
        is_active=product.is_active,
        average_rating=round(float(avg_rating), 1),
        review_count=int(review_count),
    )


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)) -> list[Category]:
    stmt = (
        select(Category)
        .where(Category.is_active.is_(True))
        .order_by(Category.name.asc())
    )
    return list(db.scalars(stmt).all())


@router.get("/products", response_model=list[ProductOut])
def list_products(
    search: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=140),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    in_stock: bool | None = Query(default=None),
    customizable: bool | None = Query(default=None),
    sort: str = Query(
        default="featured",
        pattern="^(featured|price_asc|price_desc|rating_desc|newest)$",
    ),
    db: Session = Depends(get_db),
) -> list[ProductOut]:
    rating_subq = (
        select(
            Review.product_id.label("product_id"),
            func.coalesce(func.avg(Review.rating), 0.0).label("avg_rating"),
            func.count(Review.id).label("review_count"),
        )
        .group_by(Review.product_id)
        .subquery()
    )

    stmt = (
        select(
            Product,
            func.coalesce(rating_subq.c.avg_rating, 0.0),
            func.coalesce(rating_subq.c.review_count, 0),
        )
        .options(joinedload(Product.category))
        .outerjoin(rating_subq, rating_subq.c.product_id == Product.id)
        .where(Product.is_active.is_(True), Product.deleted_at.is_(None))
    )

    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(Product.name.ilike(term), Product.description.ilike(term))
        )

    if category:
        stmt = stmt.join(Product.category).where(Category.slug == category)

    if min_price is not None:
        stmt = stmt.where(Product.price >= min_price)

    if max_price is not None:
        stmt = stmt.where(Product.price <= max_price)

    if in_stock is True:
        stmt = stmt.where(Product.stock_count > 0)
    elif in_stock is False:
        stmt = stmt.where(Product.stock_count <= 0)

    if customizable is not None:
        stmt = stmt.where(Product.is_customizable.is_(customizable))

    if sort == "price_asc":
        stmt = stmt.order_by(Product.price.asc())
    elif sort == "price_desc":
        stmt = stmt.order_by(Product.price.desc())
    elif sort == "rating_desc":
        stmt = stmt.order_by(
            func.coalesce(rating_subq.c.avg_rating, 0.0).desc(),
            Product.created_at.desc(),
        )
    elif sort == "newest":
        stmt = stmt.order_by(Product.created_at.desc())
    else:
        stmt = stmt.order_by(Product.created_at.asc())

    rows = db.execute(stmt).all()
    return [_serialize_product(prod, avg, count) for prod, avg, count in rows]


@router.get("/products/{slug_or_id}", response_model=ProductDetailOut)
def get_product_detail(
    slug_or_id: str,
    db: Session = Depends(get_db),
    optional_user_id: uuid.UUID | None = Depends(_get_optional_user_id),
) -> ProductDetailOut:
    stmt = (
        select(Product)
        .options(joinedload(Product.category))
        .where(Product.is_active.is_(True), Product.deleted_at.is_(None))
    )

    try:
        parsed_id = uuid.UUID(slug_or_id)
        stmt = stmt.where(Product.id == parsed_id)
    except ValueError:
        stmt = stmt.where(Product.slug == slug_or_id)

    product = db.scalar(stmt)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    review_rows = db.execute(
        select(Review, User.full_name)
        .join(User, User.id == Review.user_id)
        .where(Review.product_id == product.id)
        .order_by(Review.created_at.desc())
    ).all()

    reviews = [
        ReviewOut(
            id=review.id,
            user_id=review.user_id,
            reviewer_name=full_name,
            product_id=review.product_id,
            rating=review.rating,
            comment=review.comment,
            verified_buyer=review.verified_buyer,
            created_at=review.created_at,
        )
        for review, full_name in review_rows
    ]

    avg_rating = (
        sum(r.rating for r in reviews) / len(reviews) if reviews else 0.0
    )
    can_review = False
    if optional_user_id is not None:
        can_review = _has_delivered_order(db, optional_user_id, product.id) is not None

    base = _serialize_product(product, avg_rating, len(reviews))
    return ProductDetailOut(
        **base.model_dump(),
        reviews=reviews,
        can_review=can_review,
    )


@router.post(
    "/products/{product_id}/reviews",
    response_model=ReviewOut,
    status_code=status.HTTP_201_CREATED,
)
def submit_product_review(
    product_id: uuid.UUID,
    payload: ReviewCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReviewOut:
    product = db.get(Product, product_id)
    if product is None or not product.is_active or product.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    delivered_order_id = _has_delivered_order(db, current_user.id, product_id)
    if delivered_order_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only customers with a Delivered order containing this product can submit a review",
        )

    existing = db.scalar(
        select(Review).where(
            Review.user_id == current_user.id,
            Review.product_id == product_id,
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already reviewed this product",
        )

    review = Review(
        user_id=current_user.id,
        product_id=product_id,
        order_id=delivered_order_id,
        rating=payload.rating,
        comment=payload.comment,
        verified_buyer=True,
    )
    db.add(review)
    db.commit()
    db.refresh(review)

    return ReviewOut(
        id=review.id,
        user_id=review.user_id,
        reviewer_name=current_user.full_name,
        product_id=review.product_id,
        rating=review.rating,
        comment=review.comment,
        verified_buyer=review.verified_buyer,
        created_at=review.created_at,
    )

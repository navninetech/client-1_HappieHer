import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    image_url: str | None = None
    is_active: bool


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    reviewer_name: str
    product_id: uuid.UUID
    rating: int
    comment: str | None = None
    verified_buyer: bool
    created_at: datetime


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1000)


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    category_id: uuid.UUID
    category_name: str
    category_slug: str
    name: str
    slug: str
    description: str | None = None
    image_urls: list[str]
    mrp: Decimal
    price: Decimal
    gst_rate: Decimal
    stock_count: int
    is_customizable: bool
    is_active: bool
    average_rating: float = 0.0
    review_count: int = 0


class ProductDetailOut(ProductOut):
    reviews: list[ReviewOut] = []
    can_review: bool = False

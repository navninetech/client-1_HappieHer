import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import DiscountType, OrderStatus


class SalesBucketOut(BaseModel):
    label: str
    orders_count: int
    revenue: Decimal


class AdminOverviewOut(BaseModel):
    total_revenue: Decimal
    total_orders: int
    low_stock_count: int
    pending_partial_cod_balance: Decimal
    buckets: list[SalesBucketOut]


class CategoryCreateIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    slug: str = Field(min_length=2, max_length=140)
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool = True


class CategoryUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None


class ProductCreateIn(BaseModel):
    category_id: uuid.UUID
    name: str = Field(min_length=2, max_length=200)
    slug: str = Field(min_length=2, max_length=220)
    description: str | None = None
    image_urls: list[str] = Field(default_factory=list)
    mrp: Decimal = Field(gt=0)
    price: Decimal = Field(gt=0)
    gst_rate: Decimal = Field(default=Decimal("0.00"), ge=0, le=28)
    stock_count: int = Field(default=0, ge=0)
    is_customizable: bool = False
    is_active: bool = True


class ProductUpdateIn(BaseModel):
    category_id: uuid.UUID | None = None
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = None
    image_urls: list[str] | None = None
    mrp: Decimal | None = Field(default=None, gt=0)
    price: Decimal | None = Field(default=None, gt=0)
    gst_rate: Decimal | None = Field(default=None, ge=0, le=28)
    stock_count: int | None = Field(default=None, ge=0)
    is_customizable: bool | None = None
    is_active: bool | None = None


class StoreSettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    gift_wrap_fee: Decimal
    delivery_fee: Decimal
    free_delivery_threshold: Decimal
    updated_at: datetime


class StoreSettingsUpdateIn(BaseModel):
    gift_wrap_fee: Decimal | None = Field(default=None, ge=0)
    delivery_fee: Decimal | None = Field(default=None, ge=0)
    free_delivery_threshold: Decimal | None = Field(default=None, ge=0)


class CouponCreateIn(BaseModel):
    code: str = Field(min_length=2, max_length=50)
    discount_type: DiscountType
    value: Decimal = Field(gt=0)
    min_cart_value: Decimal = Field(default=Decimal("0.00"), ge=0)
    expires_at: datetime | None = None
    usage_limit: int | None = Field(default=None, ge=1)
    is_active: bool = True


class CouponOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    discount_type: DiscountType
    value: Decimal
    min_cart_value: Decimal
    expires_at: datetime | None = None
    usage_limit: int | None = None
    used_count: int
    is_active: bool


class AdminOrderUpdateIn(BaseModel):
    status: OrderStatus | None = None
    tracking_number: str | None = Field(default=None, max_length=120)


class AdminRefundIn(BaseModel):
    amount: Decimal | None = Field(default=None, gt=0)
    reason: str = Field(min_length=3, max_length=500)


class AdminCustomerOut(BaseModel):
    id: uuid.UUID
    full_name: str
    email: EmailStr
    is_verified: bool
    buyer_type: Literal["First-Time", "Returning", "No Orders"]
    total_orders: int
    total_spend: Decimal
    latest_purchase_date: datetime | None = None
    created_at: datetime


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    actor_id: uuid.UUID | None = None
    action: str
    target_entity: str
    target_id: str
    summary: str | None = None
    created_at: datetime

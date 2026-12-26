import html
import re
import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.catalog import ProductOut

_HTML_TAG_RE = re.compile(r"<[^>]+>")


def sanitize_gift_message(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = _HTML_TAG_RE.sub("", value)
    cleaned = " ".join(cleaned.split())
    cleaned = html.escape(cleaned, quote=False).strip()
    return cleaned[:250] if cleaned else None


class CustomBoxComponentIn(BaseModel):
    product_id: uuid.UUID
    quantity: int = Field(ge=1, le=20)


class CartItemCreate(BaseModel):
    product_id: uuid.UUID | None = None
    is_custom_box: bool = False
    custom_box_components: list[CustomBoxComponentIn] | None = None
    quantity: int = Field(default=1, ge=1, le=20)
    gift_wrap: bool = False
    gift_message: str | None = Field(default=None, max_length=250)

    @field_validator("gift_message", mode="before")
    @classmethod
    def _clean_gift_message(cls, v: str | None) -> str | None:
        return sanitize_gift_message(v)

    @model_validator(mode="after")
    def _validate_item_shape(self) -> "CartItemCreate":
        if self.is_custom_box:
            if not self.custom_box_components:
                raise ValueError(
                    "Custom box must include at least one customizable product"
                )
        elif self.product_id is None:
            raise ValueError("product_id is required for standard cart items")
        return self


class CartItemUpdate(BaseModel):
    quantity: int | None = Field(default=None, ge=1, le=20)
    gift_wrap: bool | None = None
    gift_message: str | None = Field(default=None, max_length=250)

    @field_validator("gift_message", mode="before")
    @classmethod
    def _clean_gift_message(cls, v: str | None) -> str | None:
        return sanitize_gift_message(v)


class CouponApplyIn(BaseModel):
    code: str = Field(min_length=2, max_length=50)

    @field_validator("code", mode="before")
    @classmethod
    def _normalize_code(cls, v: str) -> str:
        return v.strip().upper()


class CartPreviewIn(BaseModel):
    items: list[CartItemCreate] = Field(default_factory=list)
    coupon_code: str | None = Field(default=None, max_length=50)


class CustomBoxComponentOut(BaseModel):
    product_id: uuid.UUID
    name: str
    slug: str
    unit_price: Decimal
    quantity: int
    stock_count: int
    line_total: Decimal


class CartItemOut(BaseModel):
    id: uuid.UUID | None = None
    product_id: uuid.UUID | None = None
    name: str
    slug: str | None = None
    image_url: str | None = None
    is_custom_box: bool
    custom_box_components: list[CustomBoxComponentOut] = []
    unit_price: Decimal
    quantity: int
    stock_count: int
    gift_wrap: bool
    gift_message: str | None = None
    gift_wrap_charge: Decimal
    line_subtotal: Decimal


class CartSummaryOut(BaseModel):
    items: list[CartItemOut]
    subtotal: Decimal
    discount: Decimal
    gift_wrap_charge: Decimal
    delivery_fee: Decimal
    total: Decimal
    partial_cod_advance: Decimal
    partial_cod_balance: Decimal
    applied_coupon_code: str | None = None
    coupon_error: str | None = None
    gift_wrap_unit_fee: Decimal
    free_delivery_threshold: Decimal
    currency: str = "INR"


class WishlistItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    product: ProductOut
    created_at: datetime

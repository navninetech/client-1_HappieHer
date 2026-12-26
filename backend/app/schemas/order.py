import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import OrderStatus, PaymentStatus, RefundStatus
from app.schemas.commerce import CartItemCreate


class ShippingAddressSnapshot(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=10, max_length=20)
    line1: str = Field(min_length=3, max_length=255)
    line2: str | None = Field(default=None, max_length=255)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    pincode: str = Field(pattern=r"^[1-9][0-9]{5}$")


class CheckoutRequest(BaseModel):
    address_id: uuid.UUID | None = None
    shipping_address: ShippingAddressSnapshot | None = None
    items: list[CartItemCreate] | None = None
    coupon_code: str | None = Field(default=None, max_length=50)
    payment_mode: Literal["full_online", "partial_cod"] = "full_online"


class PaymentVerifyRequest(BaseModel):
    order_id: uuid.UUID
    razorpay_order_id: str = Field(min_length=4, max_length=120)
    razorpay_payment_id: str = Field(min_length=4, max_length=120)
    razorpay_signature: str = Field(min_length=10, max_length=255)
    method: str | None = Field(default=None, max_length=50)


class RefundRequestIn(BaseModel):
    reason: str = Field(min_length=5, max_length=500)


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    product_id: uuid.UUID | None = None
    product_name_snapshot: str
    unit_price_snapshot: Decimal
    gst_rate_snapshot: Decimal
    quantity: int
    is_custom_box: bool
    custom_box_snapshot: list[dict] | None = None
    gift_wrap: bool
    gift_message: str | None = None
    gift_wrap_charge_snapshot: Decimal
    line_total: Decimal


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    razorpay_order_id: str | None = None
    razorpay_payment_id: str | None = None
    method: str | None = None
    is_partial_cod: bool
    advance_paid: Decimal
    balance_due: Decimal
    status: PaymentStatus
    created_at: datetime


class RefundOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    amount: Decimal
    reason: str | None = None
    status: RefundStatus
    created_at: datetime


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_number: str
    status: OrderStatus
    tracking_number: str | None = None
    coupon_code: str | None = None
    subtotal: Decimal
    discount: Decimal
    gift_wrap_charge: Decimal
    delivery_fee: Decimal
    total: Decimal
    shipping_address_snapshot: dict
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemOut] = []
    payments: list[PaymentOut] = []


class CheckoutResponse(BaseModel):
    order: OrderOut
    razorpay_key_id: str
    razorpay_order_id: str
    amount_paise: int
    currency: str = "INR"
    is_partial_cod: bool
    advance_amount: Decimal
    balance_due: Decimal

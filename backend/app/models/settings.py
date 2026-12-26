import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.config import now_ist
from app.db.base import Base


class StoreSetting(Base):
    """Configurable store-wide pricing settings (INR), managed by admin."""

    __tablename__ = "store_settings"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    gift_wrap_fee: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), default=Decimal("49.00"), nullable=False
    )
    delivery_fee: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), default=Decimal("49.00"), nullable=False
    )
    free_delivery_threshold: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), default=Decimal("999.00"), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_ist, onupdate=now_ist, nullable=False
    )

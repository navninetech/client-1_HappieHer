"""Add store_settings table and carts.applied_coupon_code

Revision ID: 0002_store_settings_cart_coupon
Revises: 0001_initial_schema
Create Date: 2026-12-26 06:51:00.000000+05:30
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0002_store_settings_cart_coupon"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "store_settings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("gift_wrap_fee", sa.Numeric(10, 2), nullable=False, server_default="49.00"),
        sa.Column("delivery_fee", sa.Numeric(10, 2), nullable=False, server_default="49.00"),
        sa.Column("free_delivery_threshold", sa.Numeric(10, 2), nullable=False, server_default="999.00"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.add_column(
        "carts",
        sa.Column("applied_coupon_code", sa.String(length=50), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("carts", "applied_coupon_code")
    op.drop_table("store_settings")

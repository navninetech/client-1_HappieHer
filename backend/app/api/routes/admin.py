import csv
import io
import uuid
from collections import defaultdict
from decimal import Decimal
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.routes.catalog import _serialize_product
from app.core.config import IST_TIMEZONE, get_settings, now_ist
from app.core.security import require_admin
from app.db.session import get_db
from app.models.catalog import Category, Product
from app.models.commerce import Coupon
from app.models.engagement import AuditLog
from app.models.enums import OrderStatus, PaymentStatus, RefundStatus, UserRole
from app.models.order import Order, Payment, Refund
from app.models.settings import StoreSetting
from app.models.user import User
from app.schemas.admin import (
    AdminCustomerOut,
    AdminOrderUpdateIn,
    AdminOverviewOut,
    AdminRefundIn,
    AuditLogOut,
    CategoryCreateIn,
    CategoryUpdateIn,
    CouponCreateIn,
    CouponOut,
    ProductCreateIn,
    ProductUpdateIn,
    SalesBucketOut,
    StoreSettingsOut,
    StoreSettingsUpdateIn,
)
from app.schemas.catalog import CategoryOut, ProductOut
from app.schemas.order import OrderOut, RefundOut
from app.services.razorpay_client import to_paise

router = APIRouter(
    prefix="/admin",
    tags=["Admin Dashboard"],
    dependencies=[Depends(require_admin)],
)


def _log_audit(
    db: Session,
    actor_id: uuid.UUID,
    action: str,
    target_entity: str,
    target_id: str,
    summary: str,
) -> None:
    db.add(
        AuditLog(
            actor_id=actor_id,
            action=action,
            target_entity=target_entity,
            target_id=target_id,
            summary=summary,
        )
    )


# ---------------------------------------------------------------------------
# 1. Overview & Sales Analytics (IST) + CSV Export
# ---------------------------------------------------------------------------


@router.get("/analytics", response_model=AdminOverviewOut)
def get_sales_analytics(
    period: Literal["daily", "weekly", "monthly"] = Query(default="daily"),
    db: Session = Depends(get_db),
) -> AdminOverviewOut:
    orders = list(
        db.scalars(
            select(Order).where(
                Order.status.notin_([OrderStatus.CANCELLED, OrderStatus.REFUNDED])
            )
        ).all()
    )

    buckets_map: dict[str, dict] = defaultdict(
        lambda: {"count": 0, "revenue": Decimal("0.00")}
    )
    total_revenue = Decimal("0.00")

    for o in orders:
        ist_dt = o.created_at.astimezone(IST_TIMEZONE)
        if period == "daily":
            key = ist_dt.strftime("%Y-%m-%d")
        elif period == "weekly":
            iso = ist_dt.isocalendar()
            key = f"{iso.year}-W{iso.week:02d}"
        else:
            key = ist_dt.strftime("%Y-%m")

        buckets_map[key]["count"] += 1
        buckets_map[key]["revenue"] += o.total
        total_revenue += o.total

    low_stock_count = (
        db.scalar(
            select(func.count(Product.id)).where(
                Product.is_active.is_(True),
                Product.deleted_at.is_(None),
                Product.stock_count <= 10,
            )
        )
        or 0
    )

    pending_cod_balance = (
        db.scalar(
            select(func.coalesce(func.sum(Payment.balance_due), Decimal("0.00"))).where(
                Payment.is_partial_cod.is_(True),
                Payment.balance_due > Decimal("0.00"),
                Payment.status != PaymentStatus.REFUNDED,
            )
        )
        or Decimal("0.00")
    )

    buckets = [
        SalesBucketOut(
            label=k,
            orders_count=v["count"],
            revenue=v["revenue"],
        )
        for k, v in sorted(buckets_map.items())
    ]

    return AdminOverviewOut(
        total_revenue=total_revenue,
        total_orders=len(orders),
        low_stock_count=int(low_stock_count),
        pending_partial_cod_balance=pending_cod_balance,
        buckets=buckets,
    )


@router.get("/analytics/export")
def export_sales_analytics_csv(
    period: Literal["daily", "weekly", "monthly"] = Query(default="daily"),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    overview = get_sales_analytics(period=period, db=db)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Period (IST)", "Orders Count", "Revenue (INR)"])
    for b in overview.buckets:
        writer.writerow([b.label, b.orders_count, str(b.revenue)])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="happiher-sales-{period}.csv"'
        },
    )


# ---------------------------------------------------------------------------
# 2. Catalog, Inventory, Image Upload, Store Settings & Coupons
# ---------------------------------------------------------------------------


@router.get("/categories", response_model=list[CategoryOut])
def admin_list_categories(db: Session = Depends(get_db)) -> list[Category]:
    return list(db.scalars(select(Category).order_by(Category.name.asc())).all())


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def admin_create_category(
    payload: CategoryCreateIn, db: Session = Depends(get_db)
) -> Category:
    cat = Category(**payload.model_dump())
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def admin_update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdateIn,
    db: Session = Depends(get_db),
) -> Category:
    cat = db.get(Category, category_id)
    if cat is None:
        raise HTTPException(status_code=404, detail="Category not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(cat, k, v)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.get("/products", response_model=list[ProductOut])
def admin_list_products(db: Session = Depends(get_db)) -> list[ProductOut]:
    prods = list(
        db.scalars(
            select(Product)
            .options(joinedload(Product.category))
            .where(Product.deleted_at.is_(None))
            .order_by(Product.stock_count.asc(), Product.created_at.desc())
        ).all()
    )
    return [_serialize_product(p) for p in prods]


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def admin_create_product(
    payload: ProductCreateIn, db: Session = Depends(get_db)
) -> ProductOut:
    prod = Product(**payload.model_dump())
    db.add(prod)
    db.commit()
    db.refresh(prod)
    prod = db.scalar(
        select(Product)
        .options(joinedload(Product.category))
        .where(Product.id == prod.id)
    )
    assert prod is not None
    return _serialize_product(prod)


@router.patch("/products/{product_id}", response_model=ProductOut)
def admin_update_product(
    product_id: uuid.UUID,
    payload: ProductUpdateIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ProductOut:
    prod = db.scalar(
        select(Product)
        .options(joinedload(Product.category))
        .where(Product.id == product_id, Product.deleted_at.is_(None))
    )
    if prod is None:
        raise HTTPException(status_code=404, detail="Product not found")

    old_price = prod.price
    old_mrp = prod.mrp
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(prod, k, v)

    if ("price" in updates and prod.price != old_price) or (
        "mrp" in updates and prod.mrp != old_mrp
    ):
        _log_audit(
            db,
            admin_user.id,
            "product_price_updated",
            "product",
            str(prod.id),
            f"Updated {prod.name} price ₹{old_price} -> ₹{prod.price}, MRP ₹{old_mrp} -> ₹{prod.mrp}",
        )

    db.add(prod)
    db.commit()
    db.refresh(prod)
    return _serialize_product(prod)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_soft_delete_product(
    product_id: uuid.UUID,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    prod = db.get(Product, product_id)
    if prod is None or prod.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Product not found")
    prod.deleted_at = now_ist()
    prod.is_active = False
    db.add(prod)
    _log_audit(
        db,
        admin_user.id,
        "product_soft_deleted",
        "product",
        str(prod.id),
        f"Soft-deleted product {prod.name}",
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/products/upload-image")
async def admin_upload_product_image(
    file: UploadFile = File(...),
) -> dict[str, str]:
    """Upload a product image to Supabase Storage (ADM-02)."""
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase Storage credentials are not configured",
        )

    contents = await file.read()
    ext = (file.filename or "image.jpg").split(".")[-1].lower()
    object_path = f"products/{uuid.uuid4()}.{ext}"
    base = settings.supabase_url.rstrip("/")
    bucket = settings.supabase_storage_bucket

    try:
        res = httpx.post(
            f"{base}/storage/v1/object/{bucket}/{object_path}",
            headers={
                "Authorization": f"Bearer {settings.supabase_service_role_key}",
                "apikey": settings.supabase_service_role_key,
                "Content-Type": file.content_type or "image/jpeg",
            },
            content=contents,
            timeout=20.0,
        )
        res.raise_for_status()
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Supabase Storage upload failed",
        ) from exc

    public_url = f"{base}/storage/v1/object/public/{bucket}/{object_path}"
    return {"url": public_url}


@router.get("/settings", response_model=StoreSettingsOut)
def admin_get_settings(db: Session = Depends(get_db)) -> StoreSetting:
    setting = db.scalar(select(StoreSetting).limit(1))
    if setting is None:
        setting = StoreSetting()
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.patch("/settings", response_model=StoreSettingsOut)
def admin_update_settings(
    payload: StoreSettingsUpdateIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StoreSetting:
    setting = admin_get_settings(db)
    old_gift_fee = setting.gift_wrap_fee
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(setting, k, v)

    if "gift_wrap_fee" in updates and setting.gift_wrap_fee != old_gift_fee:
        _log_audit(
            db,
            admin_user.id,
            "gift_wrap_fee_updated",
            "store_setting",
            str(setting.id),
            f"Gift-wrap flat fee changed ₹{old_gift_fee} -> ₹{setting.gift_wrap_fee}",
        )

    db.add(setting)
    db.commit()
    db.refresh(setting)
    return setting


@router.get("/coupons", response_model=list[CouponOut])
def admin_list_coupons(db: Session = Depends(get_db)) -> list[Coupon]:
    return list(db.scalars(select(Coupon).order_by(Coupon.created_at.desc())).all())


@router.post("/coupons", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def admin_create_coupon(
    payload: CouponCreateIn, db: Session = Depends(get_db)
) -> Coupon:
    data = payload.model_dump()
    data["code"] = data["code"].strip().upper()
    coupon = Coupon(**data)
    db.add(coupon)
    db.commit()
    db.refresh(coupon)
    return coupon


# ---------------------------------------------------------------------------
# 3. Orders & Razorpay Refunds
# ---------------------------------------------------------------------------


@router.get("/orders", response_model=list[OrderOut])
def admin_list_orders(db: Session = Depends(get_db)) -> list[Order]:
    return list(
        db.scalars(
            select(Order)
            .options(joinedload(Order.items), joinedload(Order.payments))
            .order_by(Order.created_at.desc())
        )
        .unique()
        .all()
    )


@router.patch("/orders/{order_id}", response_model=OrderOut)
def admin_update_order(
    order_id: uuid.UUID,
    payload: AdminOrderUpdateIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Order:
    order = db.scalar(
        select(Order)
        .options(joinedload(Order.items), joinedload(Order.payments))
        .where(Order.id == order_id)
    )
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")

    old_status = order.status
    if payload.status is not None:
        order.status = payload.status
    if payload.tracking_number is not None:
        order.tracking_number = payload.tracking_number

    if payload.status == OrderStatus.CANCELLED and old_status != OrderStatus.CANCELLED:
        _log_audit(
            db,
            admin_user.id,
            "order_cancelled",
            "order",
            str(order.id),
            f"Admin cancelled order {order.order_number}",
        )

    db.add(order)
    db.commit()
    db.refresh(order)
    return order


@router.post("/orders/{order_id}/refund", response_model=RefundOut)
def admin_trigger_razorpay_refund(
    order_id: uuid.UUID,
    payload: AdminRefundIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Refund:
    settings = get_settings()
    order = db.scalar(
        select(Order)
        .options(joinedload(Order.payments))
        .where(Order.id == order_id)
        .with_for_update()
    )
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")

    payment = next(
        (
            p
            for p in order.payments
            if p.razorpay_payment_id
            and p.status in {PaymentStatus.CAPTURED, PaymentStatus.PARTIAL_PAID}
        ),
        None,
    )
    if payment is None or not payment.razorpay_payment_id:
        raise HTTPException(
            status_code=400, detail="No captured Razorpay payment found for order"
        )

    refund_amount = payload.amount or payment.advance_paid
    if refund_amount > payment.advance_paid:
        raise HTTPException(
            status_code=400, detail="Refund amount exceeds advance_paid"
        )

    if not settings.razorpay_key_id or not settings.razorpay_key_secret:
        raise HTTPException(
            status_code=503, detail="Razorpay credentials are not configured"
        )

    try:
        res = httpx.post(
            f"https://api.razorpay.com/v1/payments/{payment.razorpay_payment_id}/refund",
            auth=(settings.razorpay_key_id, settings.razorpay_key_secret),
            json={"amount": to_paise(refund_amount)},
            timeout=15.0,
        )
        res.raise_for_status()
        rzp_refund_id = str(res.json().get("id"))
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502, detail="Razorpay refund API call failed"
        ) from exc

    refund = Refund(
        payment_id=payment.id,
        order_id=order.id,
        razorpay_refund_id=rzp_refund_id,
        amount=refund_amount,
        reason=payload.reason,
        status=RefundStatus.PROCESSED,
    )
    if refund_amount == payment.advance_paid:
        payment.status = PaymentStatus.REFUNDED
        order.status = OrderStatus.REFUNDED

    db.add(refund)
    db.add(payment)
    db.add(order)
    _log_audit(
        db,
        admin_user.id,
        "refund_issued",
        "order",
        str(order.id),
        f"Issued ₹{refund_amount} refund ({rzp_refund_id}) for {order.order_number}: {payload.reason}",
    )
    db.commit()
    db.refresh(refund)
    return refund


# ---------------------------------------------------------------------------
# 4. Customers & CSV Export
# ---------------------------------------------------------------------------


@router.get("/customers", response_model=list[AdminCustomerOut])
def admin_list_customers(
    search: str | None = Query(default=None, max_length=120),
    buyer_type: Literal["all", "first_time", "returning"] = Query(default="all"),
    db: Session = Depends(get_db),
) -> list[AdminCustomerOut]:
    stmt = select(User).where(User.role == UserRole.CUSTOMER)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(or_(User.full_name.ilike(term), User.email.ilike(term)))

    users = list(db.scalars(stmt.order_by(User.created_at.desc())).all())
    results: list[AdminCustomerOut] = []

    for u in users:
        user_orders = list(
            db.scalars(
                select(Order)
                .where(Order.user_id == u.id, Order.status != OrderStatus.CANCELLED)
                .order_by(Order.created_at.desc())
            ).all()
        )
        count = len(user_orders)
        b_type: Literal["First-Time", "Returning", "No Orders"] = (
            "Returning" if count > 1 else "First-Time" if count == 1 else "No Orders"
        )

        if buyer_type == "first_time" and b_type != "First-Time":
            continue
        if buyer_type == "returning" and b_type != "Returning":
            continue

        total_spend = sum((o.total for o in user_orders), Decimal("0.00"))
        latest_dt = user_orders[0].created_at if user_orders else None

        results.append(
            AdminCustomerOut(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                is_verified=u.is_verified,
                buyer_type=b_type,
                total_orders=count,
                total_spend=total_spend,
                latest_purchase_date=latest_dt,
                created_at=u.created_at,
            )
        )

    return results


@router.get("/customers/{user_id}/orders", response_model=list[OrderOut])
def admin_customer_purchase_history(
    user_id: uuid.UUID, db: Session = Depends(get_db)
) -> list[Order]:
    return list(
        db.scalars(
            select(Order)
            .options(joinedload(Order.items), joinedload(Order.payments))
            .where(Order.user_id == user_id)
            .order_by(Order.created_at.desc())
        )
        .unique()
        .all()
    )


@router.get("/customers/export")
def admin_export_customers_csv(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    customers = admin_list_customers(search=None, buyer_type="all", db=db)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "ID",
            "Full Name",
            "Email",
            "Verified",
            "Buyer Type",
            "Total Orders",
            "Total Spend (INR)",
            "Latest Purchase (IST)",
        ]
    )
    for c in customers:
        latest_ist = (
            c.latest_purchase_date.astimezone(IST_TIMEZONE).isoformat()
            if c.latest_purchase_date
            else ""
        )
        writer.writerow(
            [
                str(c.id),
                c.full_name,
                c.email,
                c.is_verified,
                c.buyer_type,
                c.total_orders,
                str(c.total_spend),
                latest_ist,
            ]
        )

    _log_audit(
        db,
        admin_user.id,
        "export_customers_csv",
        "customer",
        "all",
        f"Exported {len(customers)} customer records to CSV",
    )
    db.commit()

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="happiher-customers.csv"'},
    )


# ---------------------------------------------------------------------------
# 5. Audit Logs (OPS-05)
# ---------------------------------------------------------------------------


@router.get("/audit-logs", response_model=list[AuditLogOut])
def admin_list_audit_logs(db: Session = Depends(get_db)) -> list[AuditLog]:
    return list(
        db.scalars(
            select(AuditLog).order_by(AuditLog.created_at.desc()).limit(100)
        ).all()
    )

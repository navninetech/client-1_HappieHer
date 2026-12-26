"""Idempotent seed script for HappiHer catalog (3 categories, 12 products)."""

from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.catalog import Category, Product
from app.models.commerce import Coupon
from app.models.enums import DiscountType
from app.models.settings import StoreSetting

CATEGORIES_DATA = [
    {
        "name": "Sanitary Pads & Kits",
        "slug": "sanitary-pads-and-kits",
        "image_url": "https://cdn.happiher.in/categories/sanitary-pads-kits.jpg",
    },
    {
        "name": "Comfort Chocolates & Treats",
        "slug": "comfort-chocolates-and-treats",
        "image_url": "https://cdn.happiher.in/categories/comfort-chocolates.jpg",
    },
    {
        "name": "Personal & Intimate Care",
        "slug": "personal-and-intimate-care",
        "image_url": "https://cdn.happiher.in/categories/personal-care.jpg",
    },
]

PRODUCTS_DATA = [
    # Category 1: Sanitary Pads & Kits (4 products)
    {
        "category_slug": "sanitary-pads-and-kits",
        "name": "HappiHer Organic Cotton Day Pads (16s)",
        "slug": "organic-cotton-day-pads-16s",
        "description": "Ultra-soft 100% organic cotton top sheet pads for rash-free daytime comfort.",
        "image_urls": ["https://cdn.happiher.in/products/day-pads-16s.jpg"],
        "mrp": Decimal("299.00"),
        "price": Decimal("249.00"),
        "gst_rate": Decimal("0.00"),
        "stock_count": 120,
        "is_customizable": True,
    },
    {
        "category_slug": "sanitary-pads-and-kits",
        "name": "HappiHer Overnight Heavy Flow XL+ Pads (12s)",
        "slug": "overnight-heavy-flow-xl-pads-12s",
        "description": "Extra-long 320mm leak-lock pads designed for peaceful overnight sleep.",
        "image_urls": ["https://cdn.happiher.in/products/night-pads-12s.jpg"],
        "mrp": Decimal("320.00"),
        "price": Decimal("279.00"),
        "gst_rate": Decimal("0.00"),
        "stock_count": 95,
        "is_customizable": True,
    },
    {
        "category_slug": "sanitary-pads-and-kits",
        "name": "HappiHer Essential Period-Care Kit",
        "slug": "essential-period-care-kit",
        "description": "Complete monthly kit with day & night pads, cramp roll-on, and disposal bags.",
        "image_urls": ["https://cdn.happiher.in/products/essential-kit.jpg"],
        "mrp": Decimal("799.00"),
        "price": Decimal("649.00"),
        "gst_rate": Decimal("5.00"),
        "stock_count": 60,
        "is_customizable": False,
    },
    {
        "category_slug": "sanitary-pads-and-kits",
        "name": "HappiHer Deluxe Comfort Period Box",
        "slug": "deluxe-comfort-period-box",
        "description": "Curated wellness box featuring organic pads, heating patch, dark chocolate, and herbal tea.",
        "image_urls": ["https://cdn.happiher.in/products/deluxe-box.jpg"],
        "mrp": Decimal("1299.00"),
        "price": Decimal("999.00"),
        "gst_rate": Decimal("12.00"),
        "stock_count": 40,
        "is_customizable": False,
    },
    # Category 2: Comfort Chocolates & Treats (4 products)
    {
        "category_slug": "comfort-chocolates-and-treats",
        "name": "70% Dark Sea Salt Comfort Bar",
        "slug": "70-dark-sea-salt-comfort-bar",
        "description": "Magnesium-rich Belgian-style 70% dark chocolate with a pinch of sea salt.",
        "image_urls": ["https://cdn.happiher.in/products/dark-sea-salt.jpg"],
        "mrp": Decimal("249.00"),
        "price": Decimal("199.00"),
        "gst_rate": Decimal("18.00"),
        "stock_count": 85,
        "is_customizable": True,
    },
    {
        "category_slug": "comfort-chocolates-and-treats",
        "name": "Roasted Almond & Cranberry Dark Bites",
        "slug": "roasted-almond-cranberry-dark-bites",
        "description": "Antioxidant-packed dark chocolate clusters with roasted almonds and tart cranberries.",
        "image_urls": ["https://cdn.happiher.in/products/almond-cranberry.jpg"],
        "mrp": Decimal("299.00"),
        "price": Decimal("249.00"),
        "gst_rate": Decimal("18.00"),
        "stock_count": 70,
        "is_customizable": True,
    },
    {
        "category_slug": "comfort-chocolates-and-treats",
        "name": "Chamomile & Ginger Soothing Herbal Tea (15 Bags)",
        "slug": "chamomile-ginger-soothing-tea",
        "description": "Caffeine-free calming blend crafted to ease bloating and cycle cramps.",
        "image_urls": ["https://cdn.happiher.in/products/chamomile-tea.jpg"],
        "mrp": Decimal("275.00"),
        "price": Decimal("225.00"),
        "gst_rate": Decimal("5.00"),
        "stock_count": 80,
        "is_customizable": True,
    },
    {
        "category_slug": "comfort-chocolates-and-treats",
        "name": "Hazelnut Praline Mood-Lift Truffles (8 pcs)",
        "slug": "hazelnut-praline-truffles",
        "description": "Velvety hazelnut praline truffles made for cozy self-care evenings.",
        "image_urls": ["https://cdn.happiher.in/products/hazelnut-truffles.jpg"],
        "mrp": Decimal("399.00"),
        "price": Decimal("349.00"),
        "gst_rate": Decimal("18.00"),
        "stock_count": 50,
        "is_customizable": True,
    },
    # Category 3: Personal & Intimate Care (4 products)
    {
        "category_slug": "personal-and-intimate-care",
        "name": "Herbal Cramp Relief Roll-On (10ml)",
        "slug": "herbal-cramp-relief-roll-on",
        "description": "Fast-acting eucalyptus, peppermint, and lavender essential oil roll-on.",
        "image_urls": ["https://cdn.happiher.in/products/cramp-roll-on.jpg"],
        "mrp": Decimal("249.00"),
        "price": Decimal("199.00"),
        "gst_rate": Decimal("12.00"),
        "stock_count": 110,
        "is_customizable": True,
    },
    {
        "category_slug": "personal-and-intimate-care",
        "name": "Self-Heating Period Cramp Patches (5s)",
        "slug": "self-heating-cramp-patches-5s",
        "description": "Air-activated 8-hour gentle warmth patches for discreet abdominal comfort.",
        "image_urls": ["https://cdn.happiher.in/products/heat-patches.jpg"],
        "mrp": Decimal("349.00"),
        "price": Decimal("299.00"),
        "gst_rate": Decimal("12.00"),
        "stock_count": 90,
        "is_customizable": True,
    },
    {
        "category_slug": "personal-and-intimate-care",
        "name": "pH-Balanced Gentle Intimate Wash (100ml)",
        "slug": "ph-balanced-intimate-wash-100ml",
        "description": "Lactic acid and chamomile formula free from parabens, sulfates, and artificial fragrance.",
        "image_urls": ["https://cdn.happiher.in/products/intimate-wash.jpg"],
        "mrp": Decimal("299.00"),
        "price": Decimal("249.00"),
        "gst_rate": Decimal("18.00"),
        "stock_count": 75,
        "is_customizable": True,
    },
    {
        "category_slug": "personal-and-intimate-care",
        "name": "Biodegradable Sanitary Disposal Bags (30s)",
        "slug": "biodegradable-disposal-bags-30s",
        "description": "Odour-locking, leak-proof compostable disposal pouches for hygienic travel and home use.",
        "image_urls": ["https://cdn.happiher.in/products/disposal-bags.jpg"],
        "mrp": Decimal("149.00"),
        "price": Decimal("119.00"),
        "gst_rate": Decimal("12.00"),
        "stock_count": 150,
        "is_customizable": True,
    },
]


def seed_catalog(db: Session) -> tuple[int, int]:
    """Insert 3 categories and 12 products idempotently."""
    category_map: dict[str, Category] = {}
    created_categories = 0
    created_products = 0

    for cat_data in CATEGORIES_DATA:
        existing = db.scalar(
            select(Category).where(Category.slug == cat_data["slug"])
        )
        if existing is None:
            existing = Category(**cat_data, is_active=True)
            db.add(existing)
            db.flush()
            created_categories += 1
        category_map[cat_data["slug"]] = existing

    for prod_data in PRODUCTS_DATA:
        existing = db.scalar(
            select(Product).where(Product.slug == prod_data["slug"])
        )
        if existing is None:
            category = category_map[prod_data["category_slug"]]
            fields = {
                k: v for k, v in prod_data.items() if k != "category_slug"
            }
            product = Product(category_id=category.id, is_active=True, **fields)
            db.add(product)
            created_products += 1

    db.commit()
    return created_categories, created_products


def seed_settings_and_coupons(db: Session) -> None:
    """Ensure default store_settings and sample coupons exist."""
    if db.scalar(select(StoreSetting).limit(1)) is None:
        db.add(
            StoreSetting(
                gift_wrap_fee=Decimal("49.00"),
                delivery_fee=Decimal("49.00"),
                free_delivery_threshold=Decimal("999.00"),
            )
        )

    sample_coupons = [
        {
            "code": "HAPPI15",
            "discount_type": DiscountType.PERCENTAGE,
            "value": Decimal("15.00"),
            "min_cart_value": Decimal("499.00"),
            "usage_limit": 500,
        },
        {
            "code": "WELCOME100",
            "discount_type": DiscountType.FLAT,
            "value": Decimal("100.00"),
            "min_cart_value": Decimal("799.00"),
            "usage_limit": 500,
        },
    ]
    for c_data in sample_coupons:
        if db.scalar(select(Coupon).where(Coupon.code == c_data["code"])) is None:
            db.add(Coupon(**c_data, is_active=True))

    db.commit()


def main() -> None:
    with SessionLocal() as db:
        cats, prods = seed_catalog(db)
        seed_settings_and_coupons(db)
        print(
            f"Seed complete: {cats} categories added, {prods} products added "
            f"(3 categories / 12 products ensured, store settings & coupons seeded)."
        )


if __name__ == "__main__":
    main()

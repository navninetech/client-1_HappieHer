from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    admin,
    calendar,
    cart,
    catalog,
    internal,
    notifications,
    orders,
    payments,
    users,
    wishlist,
)
from app.core.config import get_settings, now_ist
from app.schemas.health import HealthResponse

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="HappiHer — Your Cycle. Your Comfort. Your Happiness.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router, prefix="/api/v1")
app.include_router(catalog.router, prefix="/api")
app.include_router(cart.router, prefix="/api")
app.include_router(wishlist.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(payments.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(calendar.router, prefix="/api")
app.include_router(internal.router, prefix="/api")
app.include_router(admin.router, prefix="/api")


@app.get("/health", response_model=HealthResponse, tags=["Health"])
def health_check() -> HealthResponse:
    """Return service health status with IST (Asia/Kolkata) timestamp."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        currency="INR",
        timezone="Asia/Kolkata",
        timestamp_ist=now_ist().isoformat(),
    )

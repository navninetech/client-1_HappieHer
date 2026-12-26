from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Schema for the /health endpoint response."""

    status: str
    service: str
    currency: str
    timezone: str
    timestamp_ist: str

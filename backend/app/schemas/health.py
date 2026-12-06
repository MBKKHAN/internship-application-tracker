"""Pydantic schemas for service health and readiness responses."""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Response returned when the API process is running."""

    status: str


class ReadinessResponse(BaseModel):
    """Response returned when the API can serve database-backed requests."""

    status: str
    database: str

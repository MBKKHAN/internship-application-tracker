"""Pydantic request and allowlist response schemas for applications."""

from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from backend.app.modules.applications.models import ApplicationStatus


class CompanyCreate(BaseModel):
    """Input for creating or finding a company profile."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=200)
    website: str | None = Field(default=None, max_length=500)
    location: str | None = Field(default=None, max_length=200)


class CompanyResponse(BaseModel):
    """Public company profile representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    website: str | None
    location: str | None
    created_at: datetime
    updated_at: datetime


class CompanyUpdate(BaseModel):
    """Partial company profile update."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=200)
    website: str | None = Field(default=None, max_length=500)
    location: str | None = Field(default=None, max_length=200)
    description: str | None = None


class ApplicationCreate(BaseModel):
    """Input for creating an application."""

    model_config = ConfigDict(extra="forbid")

    role: str | None = Field(default=None, min_length=1, max_length=200)
    posting_id: int | None = None
    company_id: int | None = None
    status: ApplicationStatus = ApplicationStatus.SAVED
    notes: str | None = None
    location: str | None = Field(default=None, max_length=200)
    salary: Decimal | None = Field(default=None, ge=0)
    link: str | None = Field(default=None, max_length=3_000_000)


class ApplicationUpdate(BaseModel):
    """Partial application update; status changes use the status endpoint."""

    model_config = ConfigDict(extra="forbid")

    role: str | None = Field(default=None, min_length=1, max_length=200)
    company_id: int | None = None
    notes: str | None = None
    location: str | None = Field(default=None, max_length=200)
    salary: Decimal | None = Field(default=None, ge=0)
    link: str | None = Field(default=None, max_length=500)


class ApplicationStatusUpdate(BaseModel):
    """Input for an explicit application status transition."""

    model_config = ConfigDict(extra="forbid")

    status: ApplicationStatus
    feedback: str | None = None
    rejection_reason: str | None = None


class ApplicationResponse(BaseModel):
    """Public application representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    student_id: int
    posting_id: int | None
    company_id: int | None
    role: str
    status: ApplicationStatus
    cv_snapshot_json: str | dict[str, Any] | None = None
    notes: str | None
    location: str | None
    salary: Decimal | None
    link: str | None
    created_at: datetime
    updated_at: datetime

"""Allowlisted profile API schemas."""

from datetime import datetime

from pydantic import AnyHttpUrl, BaseModel, ConfigDict, Field

from backend.app.modules.companies.models import CompanyApprovalStatus


class StudentProfileUpdate(BaseModel):
    """Editable fields for the authenticated student's profile."""

    model_config = ConfigDict(extra="forbid")

    university_id: str | None = Field(default=None, max_length=80)
    department: str | None = Field(default=None, max_length=200)
    graduation_year: int | None = Field(default=None, ge=1900, le=2200)
    skills_json: list[str] | None = Field(default=None, max_length=100)
    cv_summary: str | None = Field(default=None, max_length=5000)
    portfolio_url: AnyHttpUrl | None = None


class StudentProfileResponse(BaseModel):
    """Public student profile fields without account or CV internals."""

    model_config = ConfigDict(from_attributes=True)

    user_id: int
    university_id: str | None
    department: str | None
    graduation_year: int | None
    skills_json: list[str]
    cv_summary: str | None
    portfolio_url: str | None
    created_at: datetime
    updated_at: datetime


class CompanyProfileCreate(BaseModel):
    """Fields an employer may provide when creating a company profile."""

    model_config = ConfigDict(extra="forbid")

    company_name: str = Field(min_length=1, max_length=200)
    industry: str | None = Field(default=None, max_length=150)
    website: AnyHttpUrl | None = None
    location: str | None = Field(default=None, max_length=200)
    description: str | None = None


class CompanyProfileUpdate(BaseModel):
    """Editable fields for an employer-owned company profile."""

    model_config = ConfigDict(extra="forbid")

    company_name: str | None = Field(default=None, min_length=1, max_length=200)
    industry: str | None = Field(default=None, max_length=150)
    website: AnyHttpUrl | None = None
    location: str | None = Field(default=None, max_length=200)
    description: str | None = None


class CompanyProfileResponse(BaseModel):
    """Company profile representation, including its approval state."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    company_name: str
    industry: str | None
    website: str | None
    location: str | None
    description: str | None
    approval_status: CompanyApprovalStatus
    review_notes: str | None
    reviewed_by_user_id: int | None
    reviewed_at: datetime | None
    created_at: datetime
    updated_at: datetime

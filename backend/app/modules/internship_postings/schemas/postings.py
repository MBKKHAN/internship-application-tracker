"""Allowlisted employer posting and student search schemas."""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.app.modules.internship_postings.models import PostingStatus


class PostingCreate(BaseModel):
    """Employer input for submitting a posting for officer approval."""

    model_config = ConfigDict(extra="forbid")

    company_id: int
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1)
    requirements_json: list[str] = Field(default_factory=list)
    location: str | None = Field(default=None, max_length=200)
    salary_min: Decimal | None = Field(default=None, ge=0)
    salary_max: Decimal | None = Field(default=None, ge=0)
    total_seats: int = Field(default=1, gt=0)
    deadline: datetime | None = None
    work_mode: str | None = Field(default=None, max_length=60)
    category: str | None = Field(default=None, max_length=120)

    @model_validator(mode="after")
    def validate_salary_range(self) -> "PostingCreate":
        """Reject an inverted salary range before it reaches the database."""

        if (
            self.salary_min is not None
            and self.salary_max is not None
            and self.salary_min > self.salary_max
        ):
            raise ValueError("salary_min must not exceed salary_max")
        return self


class PostingUpdate(BaseModel):
    """Partial posting edits; approval state is controlled by workflows."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, min_length=1)
    requirements_json: list[str] | None = None
    location: str | None = Field(default=None, max_length=200)
    salary_min: Decimal | None = Field(default=None, ge=0)
    salary_max: Decimal | None = Field(default=None, ge=0)
    total_seats: int | None = Field(default=None, gt=0)
    deadline: datetime | None = None
    work_mode: str | None = Field(default=None, max_length=60)
    category: str | None = Field(default=None, max_length=120)


class PostingResponse(BaseModel):
    """Posting details and live availability flags."""

    model_config = ConfigDict(extra="forbid")

    id: int
    company_id: int
    company_name: str
    title: str
    description: str
    requirements_json: list[str]
    location: str | None
    salary_min: Decimal | None
    salary_max: Decimal | None
    total_seats: int
    deadline: datetime | None
    work_mode: str | None
    category: str | None
    approval_status: PostingStatus
    is_open: bool
    is_expired: bool
    can_apply: bool
    remaining_seats: int
    created_at: datetime
    updated_at: datetime


class PostingSearch(BaseModel):
    """Validated optional student listing filters."""

    model_config = ConfigDict(extra="forbid")

    category: str | None = Field(default=None, max_length=120)
    work_mode: str | None = Field(default=None, max_length=60)
    location: str | None = Field(default=None, max_length=200)
    search: str | None = Field(default=None, max_length=200)

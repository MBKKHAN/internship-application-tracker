"""Allowlisted placement-officer approval schemas."""

from datetime import datetime
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field

from backend.app.modules.companies.models import CompanyApprovalStatus
from backend.app.modules.internship_postings.models import PostingStatus
from backend.app.modules.profiles.schemas.profiles import CompanyProfileResponse


class ApprovalQueueFilter(str, Enum):
    """Select pending items or items with a completed review."""

    PENDING = "pending"
    REVIEWED = "reviewed"


class ApprovalDecision(str, Enum):
    """Officer decision available on a pending item."""

    APPROVE = "approve"
    REJECT = "reject"


class ReviewRequest(BaseModel):
    """Decision and optional notes submitted by a placement officer."""

    model_config = ConfigDict(extra="forbid")

    decision: ApprovalDecision
    review_notes: str | None = Field(default=None, max_length=5000)


class InternshipPostingApprovalResponse(BaseModel):
    """Allowlisted internship posting fields needed for approval queues."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    created_by_user_id: int
    title: str
    description: str
    requirements_json: list[str]
    location: str | None
    salary_min: Decimal | None
    salary_max: Decimal | None
    deadline_at: datetime | None
    openings: int
    status: PostingStatus
    review_notes: str | None
    reviewed_by_user_id: int | None
    reviewed_at: datetime | None
    approved_by_user_id: int | None
    approved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class CompanyApprovalResponse(CompanyProfileResponse):
    """Company representation used by the officer approval queue."""

    approval_status: CompanyApprovalStatus

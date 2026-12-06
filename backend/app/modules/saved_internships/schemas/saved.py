"""Allowlisted bookmark response fields and application availability."""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict

from backend.app.modules.internship_postings.models import PostingStatus


class SavedInternshipResponse(BaseModel):
    """A saved posting with live closed, deadline, and capacity flags."""

    model_config = ConfigDict(extra="forbid")

    id: int
    posting_id: int
    title: str
    company_id: int
    company_name: str
    description: str
    location: str | None
    salary_min: Decimal | None
    salary_max: Decimal | None
    total_seats: int
    deadline: datetime | None
    category: str | None
    work_mode: str | None
    approval_status: PostingStatus
    is_open: bool
    is_expired: bool
    can_apply: bool
    remaining_seats: int
    saved_at: datetime

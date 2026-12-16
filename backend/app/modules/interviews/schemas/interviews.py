"""Allowlisted interview scheduling schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from backend.app.modules.interviews.models import InterviewStatus


class InterviewSchedule(BaseModel):
    """Employer input for scheduling or rescheduling an interview."""

    model_config = ConfigDict(extra="forbid")

    scheduled_at: datetime
    mode_or_link: str = Field(min_length=1, max_length=1000)
    meeting_notes: str | None = None


class InterviewResponse(BaseModel):
    """Public interview fields; no internal ORM relationships are exposed."""

    model_config = ConfigDict(from_attributes=True, extra="forbid")

    id: int
    application_id: int
    scheduled_by_user_id: int | None
    scheduled_at: datetime
    mode_or_link: str | None
    meeting_notes: str | None
    status: InterviewStatus
    created_at: datetime

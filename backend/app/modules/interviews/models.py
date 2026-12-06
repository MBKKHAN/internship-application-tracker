"""Interview scheduling records."""

from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import DateTime, Enum as SqlEnum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, synonym

from backend.app.db.base import Base


class InterviewStatus(str, Enum):
    """Lifecycle state for scheduled interviews."""

    SCHEDULED = "SCHEDULED"
    CANCELLED = "CANCELLED"


class Interview(Base):
    """Interview appointment associated with an application."""

    __tablename__ = "interviews"

    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, index=True
    )
    scheduled_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    scheduled_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    location: Mapped[str | None] = mapped_column(String(300))
    meeting_url: Mapped[str | None] = mapped_column(String(1000))
    notes: Mapped[str | None] = mapped_column(Text)
    meeting_notes = synonym("notes")
    mode_or_link: Mapped[str | None] = mapped_column(String(1000))
    status: Mapped[InterviewStatus] = mapped_column(
        SqlEnum(
            InterviewStatus,
            name="interview_status",
            native_enum=False,
            validate_strings=True,
        ),
        nullable=False,
        default=InterviewStatus.SCHEDULED,
        server_default=InterviewStatus.SCHEDULED.value,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

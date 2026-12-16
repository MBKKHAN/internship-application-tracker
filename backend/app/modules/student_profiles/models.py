"""Student academic profile and current CV metadata."""

from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, synonym

from backend.app.db.base import Base


class StudentProfile(Base):
    """Student-owned profile whose CV data is copied into each application."""

    __tablename__ = "student_profiles"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    student_number: Mapped[str | None] = mapped_column(String(80), unique=True, index=True)
    university_id = synonym("student_number")
    major: Mapped[str | None] = mapped_column(String(200))
    department = synonym("major")
    graduation_year: Mapped[int | None] = mapped_column(Integer)
    skills_json: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    cv_url: Mapped[str | None] = mapped_column(String(1000))
    cv_content_json: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    cv_summary: Mapped[str | None] = mapped_column(Text)
    portfolio_url: Mapped[str | None] = mapped_column(String(1000))
    bio: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

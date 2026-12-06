"""Student bookmarks for internship postings."""

from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from backend.app.db.base import Base


class SavedInternship(Base):
    """A unique saved-posting relation for one student."""

    __tablename__ = "saved_internships"
    __table_args__ = (
        UniqueConstraint("student_id", "posting_id", name="uq_saved_student_posting"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    posting_id: Mapped[int] = mapped_column(
        ForeignKey("internship_postings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

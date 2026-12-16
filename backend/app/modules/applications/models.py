"""Application lifecycle models and transition rules."""

from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import (
    DateTime,
    Enum as SqlEnum,
    ForeignKey,
    Index,
    JSON,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy import event, inspect
from sqlalchemy.engine import Connection
from sqlalchemy.orm import Mapped, Mapper, mapped_column, synonym

from backend.app.db.base import Base
from backend.app.modules.companies.models import CompanyProfile


class ApplicationStatus(str, Enum):
    """Lifecycle states for a student's application."""

    SAVED = "saved"
    APPLIED = "applied"
    ASSESSMENT = "assessment"
    INTERVIEW = "interview"
    OFFER = "offer"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


ALLOWED_STATUS_TRANSITIONS: dict[ApplicationStatus, frozenset[ApplicationStatus]] = {
    ApplicationStatus.SAVED: frozenset({ApplicationStatus.APPLIED, ApplicationStatus.WITHDRAWN}),
    ApplicationStatus.APPLIED: frozenset({
        ApplicationStatus.ASSESSMENT,
        ApplicationStatus.INTERVIEW,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
    }),
    ApplicationStatus.ASSESSMENT: frozenset({
        ApplicationStatus.INTERVIEW,
        ApplicationStatus.OFFER,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
    }),
    ApplicationStatus.INTERVIEW: frozenset({
        ApplicationStatus.OFFER,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
    }),
    ApplicationStatus.OFFER: frozenset({ApplicationStatus.WITHDRAWN}),
    ApplicationStatus.REJECTED: frozenset(),
    ApplicationStatus.WITHDRAWN: frozenset(),
}


class Application(Base):
    """Student application with a frozen copy of its CV/profile at submission."""

    __tablename__ = "applications"
    __table_args__ = (
        Index(
            "uq_applications_student_posting_not_withdrawn",
            "student_id",
            "posting_id",
            unique=True,
            sqlite_where=text("status != 'withdrawn'"),
            postgresql_where=text("status != 'withdrawn'"),
        ),
        Index("ix_applications_student_status", "student_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id = synonym("student_id")
    posting_id: Mapped[int | None] = mapped_column(
        ForeignKey("internship_postings.id", ondelete="CASCADE"), index=True
    )
    company_id: Mapped[int | None] = mapped_column(
        ForeignKey("company_profiles.id", ondelete="SET NULL"), index=True
    )
    role: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    status: Mapped[ApplicationStatus] = mapped_column(
        SqlEnum(
            ApplicationStatus,
            name="application_status",
            native_enum=False,
            validate_strings=True,
            values_callable=lambda enum_type: [item.value for item in enum_type],
        ),
        nullable=False,
        default=ApplicationStatus.SAVED,
        index=True,
    )
    cv_snapshot_json: Mapped[dict[str, object]] = mapped_column(
        JSON, nullable=False, default=dict
    )
    notes: Mapped[str | None] = mapped_column(Text)
    location: Mapped[str | None] = mapped_column(String(200))
    salary: Mapped[float | None] = mapped_column(Numeric(12, 2))
    link: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


@event.listens_for(Application, "before_update")
def _prevent_cv_snapshot_mutation(
    mapper: Mapper[Application],
    connection: Connection,
    target: Application,
) -> None:
    """Prevent ORM updates from changing a submitted profile snapshot."""

    if inspect(target).attrs.cv_snapshot_json.history.has_changes():
        raise ValueError("An application CV snapshot is immutable")

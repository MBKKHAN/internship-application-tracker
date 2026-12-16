"""Immutable application status history records."""

from datetime import datetime, timezone

from sqlalchemy import DateTime, Enum as SqlEnum, ForeignKey, Text, event
from sqlalchemy.engine import Connection
from sqlalchemy.orm import Mapped, Mapper, mapped_column

from backend.app.db.base import Base
from backend.app.modules.applications.models import ApplicationStatus


class ApplicationStatusHistory(Base):
    """Append-only record of an application status change."""

    __tablename__ = "application_status_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    changed_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    from_status: Mapped[ApplicationStatus | None] = mapped_column(
        SqlEnum(
            ApplicationStatus,
            name="history_from_status",
            native_enum=False,
            values_callable=lambda enum_type: [item.value for item in enum_type],
        )
    )
    to_status: Mapped[ApplicationStatus] = mapped_column(
        SqlEnum(
            ApplicationStatus,
            name="history_to_status",
            native_enum=False,
            values_callable=lambda enum_type: [item.value for item in enum_type],
        ),
        nullable=False,
    )
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


def _reject_mutation(
    mapper: Mapper[ApplicationStatusHistory],
    connection: Connection,
    target: ApplicationStatusHistory,
) -> None:
    raise ValueError("Application status history is append-only")


event.listen(ApplicationStatusHistory, "before_update", _reject_mutation)
event.listen(ApplicationStatusHistory, "before_delete", _reject_mutation)

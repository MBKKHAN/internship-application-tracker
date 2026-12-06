"""Reminder configuration and delivery tracking."""

from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import DateTime, Enum as SqlEnum, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from backend.app.db.base import Base


class ReminderDeliveryStatus(str, Enum):
    """Delivery state for a scheduled reminder."""

    PENDING = "PENDING"
    SENT = "SENT"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class ReminderPreference(Base):
    """Per-user reminder settings."""

    __tablename__ = "reminder_preferences"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    enabled: Mapped[bool] = mapped_column(nullable=False, default=True)
    days_before_deadline: Mapped[list[int]] = mapped_column(
        JSON, nullable=False, default=lambda: [7, 3, 1]
    )
    timezone_name: Mapped[str] = mapped_column(String(100), nullable=False, default="UTC")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class ReminderDelivery(Base):
    """Idempotency-aware reminder delivery attempt."""

    __tablename__ = "reminder_deliveries"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    posting_id: Mapped[int | None] = mapped_column(
        ForeignKey("internship_postings.id", ondelete="SET NULL"), index=True
    )
    scheduled_for: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[ReminderDeliveryStatus] = mapped_column(
        SqlEnum(
            ReminderDeliveryStatus,
            name="reminder_delivery_status",
            native_enum=False,
            validate_strings=True,
        ),
        nullable=False,
        default=ReminderDeliveryStatus.PENDING,
        index=True,
    )
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_message: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

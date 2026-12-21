
"""Authenticated notification endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.auth.dependencies import get_current_user
from backend.app.modules.auth.models import User
from backend.app.modules.notifications.models import Notification


router = APIRouter(tags=["notifications"])


class NotificationResponse(BaseModel):
    """Notification information returned to its recipient."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    body: str
    read_at: datetime | None
    created_at: datetime


class NotificationReadAllResponse(BaseModel):
    """Number of notifications marked as read."""

    updated: int


@router.get("/", response_model=list[NotificationResponse])
async def get_notifications(
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> list[Notification]:
    """List notifications belonging to the authenticated user."""

    result = await db.scalars(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
    )

    return list(result.all())


@router.post("/read-all", response_model=NotificationReadAllResponse)
async def mark_all_notifications_read(
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> NotificationReadAllResponse:
    """Mark all unread notifications belonging to the current user as read."""

    result = await db.execute(
        update(Notification)
        .where(
            Notification.user_id == current_user.id,
            Notification.read_at.is_(None),
        )
        .values(read_at=datetime.now(timezone.utc))
    )

    await db.commit()

    return NotificationReadAllResponse(updated=result.rowcount or 0)


@router.post(
    "/{notification_id}/read",
    response_model=NotificationResponse,
)
async def mark_notification_read(
    notification_id: int,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> Notification:
    """Mark one notification as read if it belongs to the current user."""

    result = await db.scalars(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
    )

    notification = result.first()

    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    if notification.read_at is None:
        notification.read_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(notification)

    return notification

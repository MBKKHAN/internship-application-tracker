"""Authorization dependencies for placement officer endpoints."""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.auth.dependencies import bearer_scheme, get_current_user
from backend.app.modules.users.models import User, UserRole


async def get_placement_officer(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_async_db),
) -> User:
    """Require officer role and return 403 for missing or non-officer credentials."""

    try:
        user = await get_current_user(credentials, db)
    except HTTPException as exc:
        if exc.status_code == status.HTTP_401_UNAUTHORIZED:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Placement officer role required",
            ) from exc
        raise
    if user.role is not UserRole.PLACEMENT_OFFICER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Placement officer role required",
        )
    if user.officer_approval_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Placement officer account is pending approval.",
        )
    return user

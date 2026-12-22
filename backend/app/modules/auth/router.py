"""Authentication HTTP routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.auth.dependencies import get_authenticated_user, get_current_user
from backend.app.modules.auth.models import User
from backend.app.modules.auth.passwords import hash_password, verify_password
from backend.app.modules.auth.schemas import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)
from backend.app.modules.auth.tokens import create_access_token
from backend.app.modules.notifications.models import Notification
from backend.app.modules.users.models import UserRole

router = APIRouter(tags=["authentication"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_async_db)) -> User:
    """Register a new active user."""

    email = payload.email.strip().lower()
    existing = await db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    role = UserRole(payload.role.value)
    user = User(
        email=email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=role,
        officer_approval_status="pending" if role is UserRole.PLACEMENT_OFFICER else "approved",
        is_active=True,
    )
    db.add(user)
    try:
        if role is UserRole.PLACEMENT_OFFICER:
            await db.flush()
            officers = await db.scalars(
                select(User).where(
                    User.role == UserRole.PLACEMENT_OFFICER,
                    User.officer_approval_status == "approved",
                    User.is_active.is_(True),
                )
            )
            db.add_all(
                Notification(
                    user_id=officer.id,
                    title="New Placement Officer Request",
                    body=f"{user.full_name} ({user.email}) requested Placement Officer access.",
                )
                for officer in officers
            )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        ) from exc
    await db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_async_db)) -> TokenResponse:
    """Authenticate a user and return a bearer access token."""

    email = payload.email.strip().lower()
    user = await db.scalar(select(User).where(User.email == email))
    invalid_credentials = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if (
        user is None
        or not user.is_active
        or not verify_password(payload.password, user.hashed_password)
    ):
        raise invalid_credentials

    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        token_type="bearer",
    )


@router.get("/me", response_model=UserResponse)
async def read_current_user(
    current_user: User = Depends(get_authenticated_user),
) -> User:
    """Return the authenticated user's public profile."""

    return current_user

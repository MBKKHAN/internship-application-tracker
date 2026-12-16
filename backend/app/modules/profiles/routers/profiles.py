"""Authenticated student and employer profile endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.auth.dependencies import get_current_user
from backend.app.modules.profiles.schemas.profiles import (
    CompanyProfileCreate,
    CompanyProfileResponse,
    CompanyProfileUpdate,
    StudentProfileResponse,
    StudentProfileUpdate,
)
from backend.app.modules.profiles.services.profiles import (
    create_company_profile,
    list_owned_company_profiles,
    read_owned_company_profile,
    read_student_profile,
    save_student_profile,
    update_company_profile,
)
from backend.app.modules.users.models import User

router = APIRouter(tags=["profiles"])


@router.get("/students/me", response_model=StudentProfileResponse)
async def get_student_profile(
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> StudentProfileResponse:
    """Read the authenticated student's profile."""

    return await read_student_profile(db, current_user)


@router.put("/students/me", response_model=StudentProfileResponse)
async def put_student_profile(
    payload: StudentProfileUpdate,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> StudentProfileResponse:
    """Create or update the authenticated student's live profile."""

    profile = await save_student_profile(
        db,
        current_user,
        payload.model_dump(exclude_unset=True),
    )
    return profile


@router.get("/companies", response_model=list[CompanyProfileResponse])
async def get_company_profiles(
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> list[CompanyProfileResponse]:
    """List only profiles owned by the authenticated employer."""

    return await list_owned_company_profiles(db, current_user)


@router.post(
    "/companies",
    response_model=CompanyProfileResponse,
    status_code=status.HTTP_201_CREATED,
)
async def post_company_profile(
    payload: CompanyProfileCreate,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> CompanyProfileResponse:
    """Create a pending company profile for the authenticated employer."""

    return await create_company_profile(
        db,
        current_user,
        payload.model_dump(),
    )


@router.get("/companies/{company_id}", response_model=CompanyProfileResponse)
async def get_company_profile(
    company_id: int,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> CompanyProfileResponse:
    """Read one employer-owned company profile."""

    return await read_owned_company_profile(db, current_user, company_id)


@router.patch("/companies/{company_id}", response_model=CompanyProfileResponse)
async def patch_company_profile(
    company_id: int,
    payload: CompanyProfileUpdate,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> CompanyProfileResponse:
    """Update an employer-owned profile and reset stale approval when needed."""

    return await update_company_profile(
        db,
        current_user,
        company_id,
        payload.model_dump(exclude_unset=True),
    )

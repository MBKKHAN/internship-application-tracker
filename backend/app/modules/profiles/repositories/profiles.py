"""Profile queries scoped to authenticated owners."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.student_profiles.models import StudentProfile


async def get_student_profile(
    db: AsyncSession,
    user_id: int,
    *,
    for_update: bool = False,
) -> StudentProfile | None:
    """Return one student's profile by its owning user key."""

    if for_update:
        return await db.scalar(
            select(StudentProfile)
            .where(StudentProfile.user_id == user_id)
            .with_for_update()
        )
    return await db.get(StudentProfile, user_id)


async def get_company_profile(
    db: AsyncSession,
    company_id: int,
    *,
    for_update: bool = False,
) -> CompanyProfile | None:
    """Return a company profile by identifier."""

    if for_update:
        return await db.scalar(
            select(CompanyProfile)
            .where(CompanyProfile.id == company_id)
            .with_for_update()
        )
    return await db.get(CompanyProfile, company_id)


async def get_company_profiles_for_owner(
    db: AsyncSession,
    owner_user_id: int,
) -> list[CompanyProfile]:
    """List only company profiles owned by the requested employer."""

    result = await db.scalars(
        select(CompanyProfile)
        .where(CompanyProfile.owner_user_id == owner_user_id)
        .order_by(CompanyProfile.name, CompanyProfile.id)
    )
    return list(result.all())


async def persist_student_profile(
    db: AsyncSession,
    profile: StudentProfile,
) -> StudentProfile:
    """Commit a student's live profile and return its refreshed state."""

    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return profile


async def persist_company_profile(
    db: AsyncSession,
    profile: CompanyProfile,
) -> CompanyProfile:
    """Commit a company profile and return its refreshed state."""

    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return profile

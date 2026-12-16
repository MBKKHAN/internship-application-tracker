"""Ownership-scoped application and interview queries."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.applications.models import Application
from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.interviews.models import Interview
from backend.app.modules.internship_postings.models import InternshipPosting


async def get_application(
    db: AsyncSession,
    application_id: int,
    *,
    for_update: bool = False,
) -> Application | None:
    """Fetch an application, optionally locking it for scheduling changes."""

    query = select(Application).where(Application.id == application_id)
    if for_update:
        query = query.with_for_update()
    return await db.scalar(query)


async def get_interview(
    db: AsyncSession,
    interview_id: int,
    *,
    for_update: bool = False,
) -> Interview | None:
    """Fetch an interview, optionally locking its lifecycle row."""

    query = select(Interview).where(Interview.id == interview_id)
    if for_update:
        query = query.with_for_update()
    return await db.scalar(query)


async def list_application_interviews(
    db: AsyncSession,
    application_id: int,
) -> list[Interview]:
    """Return all scheduled and cancelled records for an application."""

    result = await db.scalars(
        select(Interview)
        .where(Interview.application_id == application_id)
        .order_by(Interview.created_at.asc(), Interview.id.asc())
    )
    return list(result.all())


async def employer_owns_application(
    db: AsyncSession,
    application: Application,
    employer_id: int,
) -> bool:
    """Check that the application's posting belongs to this employer."""

    if application.posting_id is None:
        return False
    result = await db.scalar(
        select(CompanyProfile.id)
        .join(InternshipPosting, InternshipPosting.company_id == CompanyProfile.id)
        .where(
            InternshipPosting.id == application.posting_id,
            CompanyProfile.owner_user_id == employer_id,
        )
    )
    return result is not None


async def persist_interview(
    db: AsyncSession,
    interview: Interview,
) -> Interview:
    """Insert a new interview record and return its database values."""

    db.add(interview)
    await db.commit()
    await db.refresh(interview)
    return interview


async def persist_reschedule(
    db: AsyncSession,
    previous: Interview,
    replacement: Interview,
) -> Interview:
    """Cancel the old appointment and append its replacement atomically."""

    db.add(previous)
    db.add(replacement)
    await db.commit()
    await db.refresh(replacement)
    return replacement

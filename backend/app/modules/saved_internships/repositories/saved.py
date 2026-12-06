"""Student-scoped saved-posting queries and persistence."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.applications.models import Application
from backend.app.modules.applications.services import SEAT_CONSUMING_STATUSES
from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.internship_postings.models import InternshipPosting
from backend.app.modules.saved_internships.models import SavedInternship


async def list_saved(
    db: AsyncSession,
    student_id: int,
) -> list[tuple[SavedInternship, InternshipPosting, str, int]]:
    """Fetch saved postings, including closed and expired records."""

    used_seats = (
        select(
            Application.posting_id.label("posting_id"),
            func.count(Application.id).label("used"),
        )
        .where(Application.status.in_(SEAT_CONSUMING_STATUSES))
        .group_by(Application.posting_id)
        .subquery()
    )
    result = await db.execute(
        select(
            SavedInternship,
            InternshipPosting,
            CompanyProfile.name,
            func.coalesce(used_seats.c.used, 0),
        )
        .join(InternshipPosting, InternshipPosting.id == SavedInternship.posting_id)
        .join(CompanyProfile, CompanyProfile.id == InternshipPosting.company_id)
        .outerjoin(used_seats, used_seats.c.posting_id == InternshipPosting.id)
        .where(SavedInternship.student_id == student_id)
        .order_by(SavedInternship.created_at.desc(), SavedInternship.id.desc())
    )
    return [
        (saved, posting, company_name, int(used))
        for saved, posting, company_name, used in result.all()
    ]


async def get_saved(
    db: AsyncSession,
    student_id: int,
    posting_id: int,
) -> SavedInternship | None:
    """Find a bookmark only if it belongs to the student."""

    return await db.scalar(
        select(SavedInternship).where(
            SavedInternship.student_id == student_id,
            SavedInternship.posting_id == posting_id,
        )
    )


async def add_saved(
    db: AsyncSession,
    saved: SavedInternship,
) -> SavedInternship:
    """Persist a student's saved-posting record."""

    db.add(saved)
    await db.commit()
    await db.refresh(saved)
    return saved


async def delete_saved(db: AsyncSession, saved: SavedInternship) -> None:
    """Delete one owned bookmark."""

    await db.delete(saved)
    await db.commit()


async def count_seat_consuming_applications(
    db: AsyncSession,
    posting_id: int,
) -> int:
    """Count active applications occupying seats for this posting."""

    count = await db.scalar(
        select(func.count(Application.id)).where(
            Application.posting_id == posting_id,
            Application.status.in_(SEAT_CONSUMING_STATUSES),
        )
    )
    return int(count or 0)

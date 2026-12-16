"""Ownership-scoped posting queries and persistence."""

from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.applications.models import Application
from backend.app.modules.applications.services import SEAT_CONSUMING_STATUSES
from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.internship_postings.models import InternshipPosting


async def get_owned_company(
    db: AsyncSession,
    company_id: int,
    owner_user_id: int,
) -> CompanyProfile | None:
    """Fetch a company only when it belongs to the employer."""

    return await db.scalar(
        select(CompanyProfile).where(
            CompanyProfile.id == company_id,
            CompanyProfile.owner_user_id == owner_user_id,
        )
    )


async def get_posting(
    db: AsyncSession,
    posting_id: int,
    *,
    for_update: bool = False,
) -> InternshipPosting | None:
    """Fetch a posting, optionally locking its row for a state change."""

    if for_update:
        return await db.scalar(
            select(InternshipPosting)
            .where(InternshipPosting.id == posting_id)
            .with_for_update()
        )
    return await db.get(InternshipPosting, posting_id)


async def list_postings(
    db: AsyncSession,
    *,
    now: datetime,
    owner_user_id: int | None = None,
    category: str | None = None,
    work_mode: str | None = None,
    location: str | None = None,
    search: str | None = None,
    approved_open_only: bool = False,
) -> list[tuple[InternshipPosting, str, int]]:
    """List postings with company names and current seat consumption."""

    used_seats = (
        select(
            Application.posting_id.label("posting_id"),
            func.count(Application.id).label("used"),
        )
        .where(Application.status.in_(SEAT_CONSUMING_STATUSES))
        .group_by(Application.posting_id)
        .subquery()
    )
    query = (
        select(
            InternshipPosting,
            CompanyProfile.name,
            func.coalesce(used_seats.c.used, 0),
        )
        .join(CompanyProfile, CompanyProfile.id == InternshipPosting.company_id)
        .outerjoin(used_seats, used_seats.c.posting_id == InternshipPosting.id)
    )
    if owner_user_id is not None:
        query = query.where(CompanyProfile.owner_user_id == owner_user_id)
    if approved_open_only:
        query = query.where(
            InternshipPosting.status == "APPROVED",
            InternshipPosting.is_open.is_(True),
            (InternshipPosting.deadline_at.is_(None))
            | (InternshipPosting.deadline_at > now),
        )
    if category:
        query = query.where(InternshipPosting.category.ilike(f"%{category.strip()}%"))
    if work_mode:
        query = query.where(InternshipPosting.work_mode.ilike(f"%{work_mode.strip()}%"))
    if location:
        query = query.where(InternshipPosting.location.ilike(f"%{location.strip()}%"))
    if search:
        term = f"%{search.strip()}%"
        query = query.where(
            InternshipPosting.title.ilike(term)
            | CompanyProfile.name.ilike(term)
            | InternshipPosting.description.ilike(term)
        )
    query = query.order_by(InternshipPosting.created_at.desc(), InternshipPosting.id.desc())
    result = await db.execute(query)
    return [
        (posting, company_name, int(used))
        for posting, company_name, used in result.all()
    ]


async def persist_posting(
    db: AsyncSession,
    posting: InternshipPosting,
) -> InternshipPosting:
    """Commit a posting and return its refreshed state."""

    db.add(posting)
    await db.commit()
    await db.refresh(posting)
    return posting


async def count_seat_consuming_applications(
    db: AsyncSession,
    posting_id: int,
) -> int:
    """Count applications that currently occupy seats for the posting."""

    count = await db.scalar(
        select(func.count(Application.id)).where(
            Application.posting_id == posting_id,
            Application.status.in_(SEAT_CONSUMING_STATUSES),
        )
    )
    return int(count or 0)

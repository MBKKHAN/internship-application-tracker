"""Approval queue queries and record lookups."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.companies.models import (
    CompanyApprovalStatus,
    CompanyProfile,
)
from backend.app.modules.internship_postings.models import (
    InternshipPosting,
    PostingStatus,
)


async def list_company_profiles(
    db: AsyncSession,
    *,
    reviewed: bool,
) -> list[CompanyProfile]:
    """Return pending or previously reviewed company profiles."""

    states = (
        (CompanyApprovalStatus.APPROVED, CompanyApprovalStatus.REJECTED)
        if reviewed
        else (CompanyApprovalStatus.PENDING,)
    )
    result = await db.scalars(
        select(CompanyProfile)
        .where(CompanyProfile.approval_status.in_(states))
        .order_by(CompanyProfile.created_at, CompanyProfile.id)
    )
    return list(result.all())


async def get_company_profile(
    db: AsyncSession,
    company_id: int,
    *,
    for_update: bool = False,
) -> CompanyProfile | None:
    """Fetch a company profile for an officer review operation."""

    if for_update:
        return await db.scalar(
            select(CompanyProfile)
            .where(CompanyProfile.id == company_id)
            .with_for_update()
        )
    return await db.get(CompanyProfile, company_id)


async def list_internship_postings(
    db: AsyncSession,
    *,
    reviewed: bool,
) -> list[InternshipPosting]:
    """Return pending or previously reviewed internship postings."""

    states = (
        (PostingStatus.APPROVED, PostingStatus.REJECTED)
        if reviewed
        else (PostingStatus.PENDING,)
    )
    result = await db.scalars(
        select(InternshipPosting)
        .where(InternshipPosting.status.in_(states))
        .order_by(InternshipPosting.created_at, InternshipPosting.id)
    )
    return list(result.all())


async def get_internship_posting(
    db: AsyncSession,
    posting_id: int,
    *,
    for_update: bool = False,
) -> InternshipPosting | None:
    """Fetch a posting, optionally taking a row lock for its review."""

    if for_update:
        return await db.scalar(
            select(InternshipPosting)
            .where(InternshipPosting.id == posting_id)
            .with_for_update()
        )
    return await db.get(InternshipPosting, posting_id)


async def persist_company_review(
    db: AsyncSession,
    profile: CompanyProfile,
) -> CompanyProfile:
    """Commit a company's officer decision."""

    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return profile


async def persist_posting_review(
    db: AsyncSession,
    posting: InternshipPosting,
) -> InternshipPosting:
    """Commit a posting's officer decision."""

    db.add(posting)
    await db.commit()
    await db.refresh(posting)
    return posting

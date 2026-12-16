"""Placement officer authorization and review workflows."""

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.applications.services import approve_posting
from backend.app.modules.approvals.repositories.approvals import (
    get_company_profile,
    get_internship_posting,
    list_company_profiles,
    list_internship_postings,
    persist_company_review,
    persist_posting_review,
)
from backend.app.modules.approvals.schemas.approvals import ApprovalDecision
from backend.app.modules.companies.models import (
    CompanyApprovalStatus,
    CompanyProfile,
)
from backend.app.modules.internship_postings.models import (
    InternshipPosting,
    PostingStatus,
)
from backend.app.modules.users.models import User, UserRole


def _require_officer(user: User) -> None:
    """Enforce officer-only access at the service boundary."""

    if user.role is not UserRole.PLACEMENT_OFFICER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Placement officer role required",
        )


async def list_companies_for_review(
    db: AsyncSession,
    officer: User,
    *,
    reviewed: bool,
) -> list[CompanyProfile]:
    """List pending or reviewed companies for an authorized officer."""

    _require_officer(officer)
    return await list_company_profiles(db, reviewed=reviewed)


async def review_company_profile(
    db: AsyncSession,
    officer: User,
    company_id: int,
    decision: ApprovalDecision,
    review_notes: str | None,
) -> CompanyProfile:
    """Approve or reject one pending company profile with review metadata."""

    _require_officer(officer)
    profile = await get_company_profile(db, company_id, for_update=True)
    if profile is None:
        raise HTTPException(status_code=404, detail="Company profile not found")
    if profile.approval_status is not CompanyApprovalStatus.PENDING:
        raise HTTPException(status_code=409, detail="Company profile is not pending review")

    profile.approval_status = (
        CompanyApprovalStatus.APPROVED
        if decision is ApprovalDecision.APPROVE
        else CompanyApprovalStatus.REJECTED
    )
    profile.review_notes = review_notes
    profile.reviewed_by_user_id = officer.id
    profile.reviewed_at = datetime.now(timezone.utc)
    return await persist_company_review(db, profile)


async def list_postings_for_review(
    db: AsyncSession,
    officer: User,
    *,
    reviewed: bool,
) -> list[InternshipPosting]:
    """List pending or reviewed postings for an authorized officer."""

    _require_officer(officer)
    return await list_internship_postings(db, reviewed=reviewed)


async def review_internship_posting(
    db: AsyncSession,
    officer: User,
    posting_id: int,
    decision: ApprovalDecision,
    review_notes: str | None,
) -> InternshipPosting:
    """Approve or reject one pending posting and record its reviewer."""

    _require_officer(officer)
    posting = await get_internship_posting(db, posting_id, for_update=True)
    if posting is None:
        raise HTTPException(status_code=404, detail="Internship posting not found")
    if posting.status is not PostingStatus.PENDING:
        raise HTTPException(status_code=409, detail="Internship posting is not pending review")

    if decision is ApprovalDecision.APPROVE:
        return await approve_posting(
            db,
            posting_id,
            officer,
            review_notes=review_notes,
        )

    reviewed_at = datetime.now(timezone.utc)
    posting.status = PostingStatus.REJECTED
    posting.is_open = False
    posting.review_notes = review_notes
    posting.reviewed_by_user_id = officer.id
    posting.reviewed_at = reviewed_at
    return await persist_posting_review(db, posting)

"""Placement officer company and internship posting approval endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.approvals.routers.dependencies import get_placement_officer
from backend.app.modules.approvals.schemas.approvals import (
    ApprovalQueueFilter,
    CompanyApprovalResponse,
    InternshipPostingApprovalResponse,
    ReviewRequest,
)
from backend.app.modules.approvals.services.approvals import (
    list_companies_for_review,
    list_postings_for_review,
    review_company_profile,
    review_internship_posting,
)
from backend.app.modules.users.models import User

router = APIRouter(tags=["approvals"], dependencies=[Depends(get_placement_officer)])


@router.get("/companies", response_model=list[CompanyApprovalResponse])
async def get_companies_for_review(
    queue: ApprovalQueueFilter = Query(default=ApprovalQueueFilter.PENDING),
    db: AsyncSession = Depends(get_async_db),
    officer: User = Depends(get_placement_officer),
) -> list[CompanyApprovalResponse]:
    """List pending or already reviewed company profiles."""

    return await list_companies_for_review(
        db,
        officer,
        reviewed=queue is ApprovalQueueFilter.REVIEWED,
    )


@router.post(
    "/companies/{company_id}/review",
    response_model=CompanyApprovalResponse,
)
async def post_company_review(
    company_id: int,
    payload: ReviewRequest,
    db: AsyncSession = Depends(get_async_db),
    officer: User = Depends(get_placement_officer),
) -> CompanyApprovalResponse:
    """Record an approval or rejection decision for a company profile."""

    return await review_company_profile(
        db,
        officer,
        company_id,
        payload.decision,
        payload.review_notes,
    )


@router.get("/postings", response_model=list[InternshipPostingApprovalResponse])
async def get_postings_for_review(
    queue: ApprovalQueueFilter = Query(default=ApprovalQueueFilter.PENDING),
    db: AsyncSession = Depends(get_async_db),
    officer: User = Depends(get_placement_officer),
) -> list[InternshipPostingApprovalResponse]:
    """List pending or already reviewed internship postings."""

    return await list_postings_for_review(
        db,
        officer,
        reviewed=queue is ApprovalQueueFilter.REVIEWED,
    )


@router.post(
    "/postings/{posting_id}/review",
    response_model=InternshipPostingApprovalResponse,
)
async def post_posting_review(
    posting_id: int,
    payload: ReviewRequest,
    db: AsyncSession = Depends(get_async_db),
    officer: User = Depends(get_placement_officer),
) -> InternshipPostingApprovalResponse:
    """Record an approval or rejection decision for an internship posting."""

    return await review_internship_posting(
        db,
        officer,
        posting_id,
        payload.decision,
        payload.review_notes,
    )

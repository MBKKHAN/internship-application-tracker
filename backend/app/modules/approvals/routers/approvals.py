"""Placement officer company and internship posting approval endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.approvals.routers.dependencies import get_placement_officer
from backend.app.modules.approvals.schemas.approvals import (
    ApprovalQueueFilter,
    CompanyApprovalResponse,
    InternshipPostingApprovalResponse,
    OfficerApprovalDecision,
    OfficerApprovalResponse,
    OfficerReviewRequest,
    ReviewRequest,
)
from backend.app.modules.approvals.services.approvals import (
    list_companies_for_review,
    list_postings_for_review,
    review_company_profile,
    review_internship_posting,
)
from backend.app.modules.users.models import User
from backend.app.modules.notifications.models import Notification
from backend.app.modules.users.models import UserRole

router = APIRouter(tags=["approvals"], dependencies=[Depends(get_placement_officer)])


@router.get("/officers", response_model=list[OfficerApprovalResponse])
async def get_officer_requests(
    db: AsyncSession = Depends(get_async_db),
) -> list[OfficerApprovalResponse]:
    """List placement officer accounts with pending requests first."""

    pending_first = case(
        (User.officer_approval_status == "pending", 0),
        else_=1,
    )
    result = await db.scalars(
        select(User)
        .where(User.role == UserRole.PLACEMENT_OFFICER)
        .order_by(pending_first, User.created_at.desc(), User.id.desc())
    )
    return list(result.all())


@router.post(
    "/officers/{user_id}/review",
    response_model=OfficerApprovalResponse,
)
async def post_officer_review(
    user_id: int,
    payload: OfficerReviewRequest,
    db: AsyncSession = Depends(get_async_db),
    officer: User = Depends(get_placement_officer),
) -> OfficerApprovalResponse:
    """Approve or reject a pending placement officer account."""

    if user_id == officer.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Placement officers cannot review their own account.",
        )

    target = await db.scalar(
        select(User)
        .where(
            User.id == user_id,
            User.role == UserRole.PLACEMENT_OFFICER,
        )
        .with_for_update()
    )
    if target is None:
        raise HTTPException(status_code=404, detail="Placement officer request not found")
    if target.officer_approval_status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Placement officer request has already been reviewed.",
        )

    target.officer_approval_status = payload.decision.value
    if payload.decision is OfficerApprovalDecision.APPROVED:
        title = "Placement Officer Access Approved"
        message = "Your Placement Officer access request has been approved."
    else:
        title = "Placement Officer Request Rejected"
        message = "Your Placement Officer access request has been rejected."
    if payload.review_notes:
        message = f"{message} Review notes: {payload.review_notes}"

    db.add(Notification(user_id=target.id, title=title, body=message))
    await db.commit()
    await db.refresh(target)
    return target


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

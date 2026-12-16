"""Posting creation, ownership, approval, and availability workflows."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.auth.models import User
from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.internship_postings.models import InternshipPosting, PostingStatus
from backend.app.modules.internship_postings.repositories import postings as repository
from backend.app.modules.internship_postings.schemas.postings import PostingCreate, PostingUpdate
from backend.app.modules.users.models import UserRole


def _http_error(code: int, detail: str) -> HTTPException:
    return HTTPException(status_code=code, detail=detail)


def _is_expired(deadline: datetime | None, now: datetime) -> bool:
    if deadline is None:
        return False
    if deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)
    return deadline <= now


def _response(
    posting: InternshipPosting,
    company_name: str,
    used_seats: int,
    now: datetime,
) -> dict[str, Any]:
    remaining = max(0, posting.openings - used_seats)
    expired = _is_expired(posting.deadline_at, now)
    can_apply = (
        posting.status is PostingStatus.APPROVED
        and posting.is_open
        and not expired
        and remaining > 0
    )
    return {
        "id": posting.id,
        "company_id": posting.company_id,
        "company_name": company_name,
        "title": posting.title,
        "description": posting.description,
        "requirements_json": posting.requirements_json,
        "location": posting.location,
        "salary_min": posting.salary_min,
        "salary_max": posting.salary_max,
        "total_seats": posting.openings,
        "deadline": posting.deadline_at,
        "work_mode": posting.work_mode,
        "category": posting.category,
        "approval_status": posting.status,
        "is_open": posting.is_open,
        "is_expired": expired,
        "can_apply": can_apply,
        "remaining_seats": remaining,
        "created_at": posting.created_at,
        "updated_at": posting.updated_at,
    }


async def _owned_posting(
    db: AsyncSession,
    posting_id: int,
    current_user: User,
    *,
    for_update: bool = False,
) -> tuple[InternshipPosting, str]:
    posting = await repository.get_posting(db, posting_id, for_update=for_update)
    if posting is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Internship posting not found")
    company = await db.get(CompanyProfile, posting.company_id)
    if company is None or company.owner_user_id != current_user.id:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Internship posting not found")
    return posting, company.name


async def create_posting(
    db: AsyncSession,
    current_user: User,
    payload: PostingCreate,
) -> dict[str, Any]:
    """Create a closed, pending posting owned by the authenticated employer."""

    if current_user.role is not UserRole.EMPLOYER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only employers can create postings")
    company = await repository.get_owned_company(db, payload.company_id, current_user.id)
    if company is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Company profile not found")
    now = datetime.now(timezone.utc)
    posting = InternshipPosting(
        company_id=company.id,
        created_by_user_id=current_user.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        requirements_json=payload.requirements_json,
        location=payload.location,
        salary_min=payload.salary_min,
        salary_max=payload.salary_max,
        openings=payload.total_seats,
        deadline_at=payload.deadline,
        work_mode=payload.work_mode,
        category=payload.category,
        status=PostingStatus.PENDING,
        is_open=False,
        created_at=now,
        updated_at=now,
    )
    posting = await repository.persist_posting(db, posting)
    return _response(posting, company.name, 0, now)


async def list_employer_postings(
    db: AsyncSession,
    current_user: User,
) -> list[dict[str, Any]]:
    """Return all postings owned by the current employer."""

    if current_user.role is not UserRole.EMPLOYER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only employers can view their postings")
    now = datetime.now(timezone.utc)
    rows = await repository.list_postings(
        db,
        now=now,
        owner_user_id=current_user.id,
    )
    return [_response(posting, name, used, now) for posting, name, used in rows]


async def list_student_postings(
    db: AsyncSession,
    current_user: User,
    *,
    category: str | None,
    work_mode: str | None,
    location: str | None,
    search: str | None,
) -> list[dict[str, Any]]:
    """List only approved, open, and non-expired postings for students."""

    if current_user.role is not UserRole.STUDENT:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only students can browse postings")
    now = datetime.now(timezone.utc)
    rows = await repository.list_postings(
        db,
        now=now,
        category=category,
        work_mode=work_mode,
        location=location,
        search=search,
        approved_open_only=True,
    )
    return [_response(posting, name, used, now) for posting, name, used in rows]


async def update_posting(
    db: AsyncSession,
    current_user: User,
    posting_id: int,
    payload: PostingUpdate,
) -> dict[str, Any]:
    """Apply employer edits and require renewed approval for material changes."""

    if current_user.role is not UserRole.EMPLOYER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only employers can update postings")
    posting, company_name = await _owned_posting(
        db, posting_id, current_user, for_update=True
    )
    values = payload.model_dump(exclude_unset=True)
    field_map = {
        "total_seats": "openings",
        "deadline": "deadline_at",
    }
    changed = False
    for field, value in values.items():
        if value is None and field in {"title", "description", "requirements_json", "total_seats"}:
            raise _http_error(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"{field} cannot be null",
            )
        attribute = field_map.get(field, field)
        if getattr(posting, attribute) != value:
            setattr(posting, attribute, value)
            changed = True

    if (
        posting.salary_min is not None
        and posting.salary_max is not None
        and Decimal(str(posting.salary_min)) > Decimal(str(posting.salary_max))
    ):
        raise _http_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "salary_min must not exceed salary_max",
        )
    if changed and posting.status in {PostingStatus.APPROVED, PostingStatus.REJECTED}:
        posting.status = PostingStatus.PENDING
        posting.is_open = False
        posting.approved_by_user_id = None
        posting.approved_at = None
        posting.reviewed_by_user_id = None
        posting.reviewed_at = None
        posting.review_notes = None

    now = datetime.now(timezone.utc)
    posting.updated_at = now
    await db.commit()
    await db.refresh(posting)
    used = await repository.count_seat_consuming_applications(db, posting.id)
    return _response(posting, company_name, used, now)


async def close_posting(
    db: AsyncSession,
    current_user: User,
    posting_id: int,
) -> dict[str, Any]:
    """Stop accepting applications without deleting the posting or its history."""

    if current_user.role is not UserRole.EMPLOYER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only employers can close postings")
    posting, company_name = await _owned_posting(
        db, posting_id, current_user, for_update=True
    )
    posting.is_open = False
    posting.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(posting)
    used = await repository.count_seat_consuming_applications(db, posting.id)
    return _response(posting, company_name, used, datetime.now(timezone.utc))


async def open_posting(
    db: AsyncSession,
    current_user: User,
    posting_id: int,
) -> dict[str, Any]:
    """Reopen an approved, non-expired posting with available capacity."""

    if current_user.role is not UserRole.EMPLOYER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only employers can open postings")
    posting, company_name = await _owned_posting(
        db, posting_id, current_user, for_update=True
    )
    if posting.status is not PostingStatus.APPROVED:
        raise _http_error(status.HTTP_409_CONFLICT, "Only approved postings can be opened")
    now = datetime.now(timezone.utc)
    if _is_expired(posting.deadline_at, now):
        raise _http_error(status.HTTP_409_CONFLICT, "Posting deadline has passed")
    used = await repository.count_seat_consuming_applications(db, posting.id)
    if used >= posting.openings:
        raise _http_error(status.HTTP_409_CONFLICT, "Posting has no remaining seats")
    posting.is_open = True
    posting.updated_at = now
    await db.commit()
    await db.refresh(posting)
    return _response(posting, company_name, used, now)

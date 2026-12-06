"""Student bookmark workflows and posting availability indicators."""

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.auth.models import User
from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.internship_postings.models import InternshipPosting, PostingStatus
from backend.app.modules.saved_internships.models import SavedInternship
from backend.app.modules.saved_internships.repositories import saved as repository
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
    saved: SavedInternship,
    posting: InternshipPosting,
    company_name: str,
    used_seats: int,
    now: datetime,
) -> dict[str, object]:
    remaining = max(0, posting.openings - used_seats)
    expired = _is_expired(posting.deadline_at, now)
    return {
        "id": saved.id,
        "posting_id": posting.id,
        "title": posting.title,
        "company_id": posting.company_id,
        "company_name": company_name,
        "description": posting.description,
        "location": posting.location,
        "salary_min": posting.salary_min,
        "salary_max": posting.salary_max,
        "total_seats": posting.openings,
        "deadline": posting.deadline_at,
        "category": posting.category,
        "work_mode": posting.work_mode,
        "approval_status": posting.status,
        "is_open": posting.is_open,
        "is_expired": expired,
        "can_apply": (
            posting.status is PostingStatus.APPROVED
            and posting.is_open
            and not expired
            and remaining > 0
        ),
        "remaining_seats": remaining,
        "saved_at": saved.created_at,
    }


def _require_student(current_user: User) -> None:
    if current_user.role is not UserRole.STUDENT:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only students can manage saved postings")


async def list_saved(
    db: AsyncSession,
    current_user: User,
) -> list[dict[str, object]]:
    """List a student's saved postings, including those no longer open."""

    _require_student(current_user)
    now = datetime.now(timezone.utc)
    rows = await repository.list_saved(db, current_user.id)
    return [
        _response(saved, posting, company_name, used, now)
        for saved, posting, company_name, used in rows
    ]


async def add_saved(
    db: AsyncSession,
    current_user: User,
    posting_id: int,
) -> dict[str, object]:
    """Save an approved posting; the unique constraint prevents duplicates."""

    _require_student(current_user)
    posting = await db.get(InternshipPosting, posting_id)
    if posting is None or posting.status is not PostingStatus.APPROVED:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Approved posting not found")
    existing = await repository.get_saved(db, current_user.id, posting_id)
    if existing is not None:
        raise _http_error(status.HTTP_409_CONFLICT, "Posting is already saved")
    saved = SavedInternship(student_id=current_user.id, posting_id=posting_id)
    try:
        saved = await repository.add_saved(db, saved)
    except IntegrityError as exc:
        await db.rollback()
        raise _http_error(status.HTTP_409_CONFLICT, "Posting is already saved") from exc
    now = datetime.now(timezone.utc)
    company = await db.get(CompanyProfile, posting.company_id)
    if company is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Company profile not found")
    used = await repository.count_seat_consuming_applications(db, posting.id)
    return _response(saved, posting, company.name, used, now)


async def remove_saved(
    db: AsyncSession,
    current_user: User,
    posting_id: int,
) -> None:
    """Remove a saved posting without affecting its application history."""

    _require_student(current_user)
    saved = await repository.get_saved(db, current_user.id, posting_id)
    if saved is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Saved posting not found")
    await repository.delete_saved(db, saved)

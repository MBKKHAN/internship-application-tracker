"""Business-rule guards for application submission and lifecycle changes."""

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.application_status_history.models import ApplicationStatusHistory
from backend.app.modules.applications.models import (
    ALLOWED_STATUS_TRANSITIONS,
    Application,
    ApplicationStatus,
)
from backend.app.modules.auth.models import User
from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.employer_feedback.models import EmployerFeedback
from backend.app.modules.internship_postings.models import (
    InternshipPosting,
    PostingStatus,
)
from backend.app.modules.student_profiles.models import StudentProfile
from backend.app.modules.users.models import UserRole

SEAT_CONSUMING_STATUSES = (
    ApplicationStatus.APPLIED,
    ApplicationStatus.ASSESSMENT,
    ApplicationStatus.INTERVIEW,
    ApplicationStatus.OFFER,
)


def _http_error(code: int, detail: str) -> HTTPException:
    return HTTPException(status_code=code, detail=detail)


async def _check_posting_is_open(
    db: AsyncSession,
    posting_id: int,
    *,
    check_capacity: bool,
) -> InternshipPosting:
    """Lock and validate an approved posting before a seat-consuming action."""

    posting = await db.scalar(
        select(InternshipPosting)
        .where(InternshipPosting.id == posting_id)
        .with_for_update()
    )
    if posting is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Internship posting not found")
    if posting.status is not PostingStatus.APPROVED:
        raise _http_error(status.HTTP_409_CONFLICT, "Internship posting is not approved")
    if not posting.is_open:
        raise _http_error(status.HTTP_409_CONFLICT, "Internship posting is closed")
    now = datetime.now(timezone.utc)
    if posting.deadline_at is not None:
        deadline = posting.deadline_at
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=timezone.utc)
        if deadline <= now:
            raise _http_error(status.HTTP_409_CONFLICT, "Internship posting deadline has passed")

    if check_capacity:
        used_seats = await db.scalar(
            select(func.count(Application.id)).where(
                Application.posting_id == posting_id,
                Application.status.in_(SEAT_CONSUMING_STATUSES),
            )
        )
        if (used_seats or 0) >= posting.openings:
            raise _http_error(status.HTTP_409_CONFLICT, "Internship posting has no remaining seats")
    return posting


async def create_student_application(
    db: AsyncSession,
    current_user: User,
    *,
    role: str | None,
    status_value: ApplicationStatus,
    posting_id: int | None,
    company_id: int | None,
    location: str | None,
    salary: float | None,
    link: str | None,
    notes: str | None,
) -> Application:
    """Create an owned application and freeze the current CV/profile snapshot."""

    if current_user.role is not UserRole.STUDENT:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only students can create applications")
    if status_value not in {ApplicationStatus.SAVED, ApplicationStatus.APPLIED}:
        raise _http_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "New applications must start as saved or applied",
        )

    posting: InternshipPosting | None = None
    if posting_id is not None:
        posting = await _check_posting_is_open(
            db,
            posting_id,
            check_capacity=status_value in SEAT_CONSUMING_STATUSES,
        )
        duplicate = await db.scalar(
            select(Application.id).where(
                Application.student_id == current_user.id,
                Application.posting_id == posting_id,
                Application.status != ApplicationStatus.WITHDRAWN,
            )
        )
        if duplicate is not None:
            raise _http_error(
                status.HTTP_409_CONFLICT,
                "An active application already exists for this internship",
            )

    if company_id is not None and await db.get(CompanyProfile, company_id) is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Company not found")
    if posting is None and (role is None or not role.strip()):
        raise _http_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "Role is required when no internship posting is selected",
        )

    profile = await db.get(StudentProfile, current_user.id)
    snapshot: dict[str, object] = {
        "full_name": current_user.full_name,
        "email": current_user.email,
    }
    if profile is not None:
        snapshot.update(
            {
                "student_number": profile.student_number,
                "university_id": profile.university_id,
                "major": profile.major,
                "department": profile.department,
                "graduation_year": profile.graduation_year,
                "skills": profile.skills_json,
                "cv_url": profile.cv_url,
                "cv_content": profile.cv_content_json,
                "cv_summary": profile.cv_summary,
                "portfolio_url": profile.portfolio_url,
            }
        )

    application = Application(
        student_id=current_user.id,
        posting_id=posting_id,
        company_id=posting.company_id if posting is not None else company_id,
        role=posting.title if posting is not None else role.strip(),
        status=status_value,
        cv_snapshot_json=snapshot,
        location=posting.location if posting is not None else location,
        salary=salary,
        link=link,
        notes=notes,
    )
    db.add(application)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        constraint_name = getattr(getattr(exc.orig, "diag", None), "constraint_name", None)
        error_text = str(exc.orig).lower()
        is_duplicate = (
            constraint_name == "uq_applications_student_posting_not_withdrawn"
            or "uq_applications_student_posting_not_withdrawn" in error_text
            or "unique constraint failed: applications.student_id, applications.posting_id"
            in error_text
        )
        if not is_duplicate:
            raise
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "An active application already exists for this internship",
        ) from exc
    await db.refresh(application)
    return application


async def transition_application(
    db: AsyncSession,
    application: Application,
    actor: User,
    target: ApplicationStatus,
    *,
    feedback: str | None = None,
    rejection_reason: str | None = None,
) -> Application:
    """Validate RBAC and transition rules, then append immutable audit history."""

    if actor.role is UserRole.STUDENT:
        if actor.id != application.student_id:
            raise _http_error(status.HTTP_403_FORBIDDEN, "You do not own this application")
    elif actor.role is UserRole.EMPLOYER:
        if application.posting_id is None:
            raise _http_error(status.HTTP_403_FORBIDDEN, "This application has no employer posting")
        posting = await db.get(InternshipPosting, application.posting_id)
        company = await db.get(CompanyProfile, posting.company_id) if posting else None
        if company is None or company.owner_user_id != actor.id:
            raise _http_error(status.HTTP_403_FORBIDDEN, "You do not manage this internship")
    elif actor.role is not UserRole.PLACEMENT_OFFICER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Role cannot update application status")

    if target is application.status:
        return application
    if target not in ALLOWED_STATUS_TRANSITIONS[application.status]:
        raise _http_error(
            status.HTTP_409_CONFLICT,
            f"Cannot transition from {application.status.value} to {target.value}",
        )
    if actor.role is UserRole.STUDENT and target not in {
        ApplicationStatus.APPLIED,
        ApplicationStatus.WITHDRAWN,
    }:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "Students may submit or withdraw applications, not set employer decisions",
        )
    if actor.role is UserRole.EMPLOYER and target not in {
        ApplicationStatus.ASSESSMENT,
        ApplicationStatus.INTERVIEW,
        ApplicationStatus.OFFER,
        ApplicationStatus.REJECTED,
    }:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "Employers may only advance or reject applications",
        )

    if (
        actor.role is UserRole.STUDENT
        and application.status not in SEAT_CONSUMING_STATUSES
        and target in SEAT_CONSUMING_STATUSES
        and application.posting_id is not None
    ):
        await _check_posting_is_open(db, application.posting_id, check_capacity=True)

    previous = application.status
    application.status = target
    db.add(
        ApplicationStatusHistory(
            application_id=application.id,
            changed_by_user_id=actor.id,
            from_status=previous,
            to_status=target,
            reason=rejection_reason or feedback,
        )
    )
    if (
        actor.role is UserRole.EMPLOYER
        and target is ApplicationStatus.REJECTED
        and (feedback or rejection_reason)
    ):
        db.add(
            EmployerFeedback(
                application_id=application.id,
                employer_user_id=actor.id,
                feedback=feedback,
                rejection_reason=rejection_reason,
            )
        )
    await db.commit()
    await db.refresh(application)
    return application


async def approve_posting(
    db: AsyncSession,
    posting_id: int,
    placement_officer: User,
    *,
    review_notes: str | None = None,
) -> InternshipPosting:
    """Approve a posting only through the placement-officer capability."""

    if placement_officer.role is not UserRole.PLACEMENT_OFFICER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Placement officer role required")
    posting = await db.get(InternshipPosting, posting_id, with_for_update=True)
    if posting is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Internship posting not found")
    if posting.status is not PostingStatus.PENDING:
        raise _http_error(status.HTTP_409_CONFLICT, "Only pending postings can be approved")
    if posting.deadline_at is not None:
        deadline = posting.deadline_at
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=timezone.utc)
        if deadline <= datetime.now(timezone.utc):
            raise _http_error(
                status.HTTP_409_CONFLICT,
                "Expired internship postings cannot be approved",
            )
    reviewed_at = datetime.now(timezone.utc)
    posting.status = PostingStatus.APPROVED
    posting.is_open = True
    posting.approved_by_user_id = placement_officer.id
    posting.approved_at = reviewed_at
    posting.reviewed_by_user_id = placement_officer.id
    posting.reviewed_at = reviewed_at
    posting.review_notes = review_notes
    await db.commit()
    await db.refresh(posting)
    return posting

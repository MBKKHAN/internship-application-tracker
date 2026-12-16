"""Employer interview scheduling with retained cancellation history."""

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.applications.models import Application
from backend.app.modules.auth.models import User
from backend.app.modules.interviews.models import Interview, InterviewStatus
from backend.app.modules.interviews.repositories import interviews as repository
from backend.app.modules.interviews.schemas.interviews import InterviewSchedule
from backend.app.modules.users.models import UserRole


def _http_error(code: int, detail: str) -> HTTPException:
    return HTTPException(status_code=code, detail=detail)


def _ensure_future(scheduled_at: datetime) -> datetime:
    if scheduled_at.tzinfo is None:
        scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)
    if scheduled_at <= datetime.now(timezone.utc):
        raise _http_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "Interview time must be in the future",
        )
    return scheduled_at


async def _authorized_application(
    db: AsyncSession,
    application_id: int,
    current_user: User,
    *,
    for_update: bool = False,
) -> Application:
    application = await repository.get_application(
        db, application_id, for_update=for_update
    )
    if application is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Application not found")
    if current_user.role is UserRole.EMPLOYER:
        if not await repository.employer_owns_application(
            db, application, current_user.id
        ):
            raise _http_error(status.HTTP_404_NOT_FOUND, "Application not found")
    elif current_user.role is UserRole.STUDENT:
        if application.student_id != current_user.id:
            raise _http_error(status.HTTP_404_NOT_FOUND, "Application not found")
    else:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Role cannot access interviews")
    return application


async def _authorized_interview(
    db: AsyncSession,
    interview_id: int,
    current_user: User,
    *,
    for_update: bool = False,
) -> Interview:
    interview = await repository.get_interview(
        db, interview_id, for_update=for_update
    )
    if interview is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "Interview not found")
    await _authorized_application(
        db,
        interview.application_id,
        current_user,
        for_update=for_update,
    )
    return interview


def _new_interview(
    application_id: int,
    current_user: User,
    payload: InterviewSchedule,
) -> Interview:
    scheduled_at = _ensure_future(payload.scheduled_at)
    return Interview(
        application_id=application_id,
        scheduled_by_user_id=current_user.id,
        scheduled_at=scheduled_at,
        mode_or_link=payload.mode_or_link.strip(),
        meeting_url=(
            payload.mode_or_link.strip()
            if payload.mode_or_link.strip().startswith(("https://", "http://"))
            else None
        ),
        location=(
            None
            if payload.mode_or_link.strip().startswith(("https://", "http://"))
            else payload.mode_or_link.strip()
        ),
        meeting_notes=payload.meeting_notes,
        status=InterviewStatus.SCHEDULED,
    )


async def list_interviews(
    db: AsyncSession,
    application_id: int,
    current_user: User,
) -> list[Interview]:
    """List appointment history for an application owner or its employer."""

    await _authorized_application(db, application_id, current_user)
    return await repository.list_application_interviews(db, application_id)


async def create_interview(
    db: AsyncSession,
    application_id: int,
    current_user: User,
    payload: InterviewSchedule,
) -> Interview:
    """Schedule an appointment on an employer-owned posting application."""

    if current_user.role is not UserRole.EMPLOYER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only employers can schedule interviews")
    await _authorized_application(db, application_id, current_user, for_update=True)
    return await repository.persist_interview(
        db,
        _new_interview(application_id, current_user, payload),
    )


async def reschedule_interview(
    db: AsyncSession,
    interview_id: int,
    current_user: User,
    payload: InterviewSchedule,
) -> Interview:
    """Retain the prior appointment as cancelled and append a replacement."""

    if current_user.role is not UserRole.EMPLOYER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only employers can reschedule interviews")
    interview = await _authorized_interview(
        db, interview_id, current_user, for_update=True
    )
    if interview.status is InterviewStatus.CANCELLED:
        raise _http_error(status.HTTP_409_CONFLICT, "Cancelled interviews cannot be rescheduled")
    interview.status = InterviewStatus.CANCELLED
    return await repository.persist_reschedule(
        db,
        interview,
        _new_interview(interview.application_id, current_user, payload),
    )


async def cancel_interview(
    db: AsyncSession,
    interview_id: int,
    current_user: User,
) -> Interview:
    """Cancel an appointment without deleting its record."""

    if current_user.role is not UserRole.EMPLOYER:
        raise _http_error(status.HTTP_403_FORBIDDEN, "Only employers can cancel interviews")
    interview = await _authorized_interview(
        db, interview_id, current_user, for_update=True
    )
    if interview.status is InterviewStatus.CANCELLED:
        raise _http_error(status.HTTP_409_CONFLICT, "Interview is already cancelled")
    interview.status = InterviewStatus.CANCELLED
    await db.commit()
    await db.refresh(interview)
    return interview

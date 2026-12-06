"""Employer scheduling and application interview-history routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.interviews.models import Interview
from backend.app.modules.auth.dependencies import get_current_user
from backend.app.modules.auth.models import User
from backend.app.modules.interviews.schemas.interviews import (
    InterviewResponse,
    InterviewSchedule,
)
from backend.app.modules.interviews.services import interviews as service

router = APIRouter(tags=["interviews"])


@router.get(
    "/applications/{application_id}",
    response_model=list[InterviewResponse],
)
async def list_interviews(
    application_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> list[Interview]:
    """List appointment history for an application owner or employer."""

    return await service.list_interviews(db, application_id, current_user)


@router.post(
    "/applications/{application_id}",
    response_model=InterviewResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_interview(
    application_id: int,
    payload: InterviewSchedule,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> InterviewResponse:
    """Schedule an interview for an application."""

    return await service.create_interview(
        db, application_id, current_user, payload
    )


@router.post("/{interview_id}/reschedule", response_model=InterviewResponse)
async def reschedule_interview(
    interview_id: int,
    payload: InterviewSchedule,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> InterviewResponse:
    """Cancel the old slot and create a replacement slot."""

    return await service.reschedule_interview(
        db, interview_id, current_user, payload
    )


@router.post("/{interview_id}/cancel", response_model=InterviewResponse)
async def cancel_interview(
    interview_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> InterviewResponse:
    """Cancel an appointment while retaining its history."""

    return await service.cancel_interview(db, interview_id, current_user)

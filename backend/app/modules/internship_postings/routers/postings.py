"""Employer posting management and student posting search routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.auth.dependencies import get_current_user
from backend.app.modules.auth.models import User
from backend.app.modules.internship_postings.schemas.postings import (
    PostingCreate,
    PostingResponse,
    PostingUpdate,
)
from backend.app.modules.internship_postings.services import postings as service

router = APIRouter(tags=["internship-postings"])


@router.get("/mine", response_model=list[PostingResponse])
async def get_my_postings(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> list[dict[str, object]]:
    """List postings owned by the authenticated employer."""

    return await service.list_employer_postings(db, current_user)


@router.get("/", response_model=list[PostingResponse])
async def search_postings(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
    category: Annotated[str | None, Query(max_length=120)] = None,
    work_mode: Annotated[str | None, Query(max_length=60)] = None,
    location: Annotated[str | None, Query(max_length=200)] = None,
    search: Annotated[str | None, Query(max_length=200)] = None,
) -> list[dict[str, object]]:
    """Search approved and open postings as a student."""

    return await service.list_student_postings(
        db,
        current_user,
        category=category,
        work_mode=work_mode,
        location=location,
        search=search,
    )


@router.post("/", response_model=PostingResponse, status_code=status.HTTP_201_CREATED)
async def create_posting(
    payload: PostingCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> dict[str, object]:
    """Submit a new internship posting for approval."""

    return await service.create_posting(db, current_user, payload)


@router.patch("/{posting_id}", response_model=PostingResponse)
async def update_posting(
    posting_id: int,
    payload: PostingUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> dict[str, object]:
    """Update an employer-owned posting."""

    return await service.update_posting(db, current_user, posting_id, payload)


@router.post("/{posting_id}/close", response_model=PostingResponse)
async def close_posting(
    posting_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> dict[str, object]:
    """Close an employer-owned posting."""

    return await service.close_posting(db, current_user, posting_id)


@router.post("/{posting_id}/open", response_model=PostingResponse)
async def open_posting(
    posting_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> dict[str, object]:
    """Reopen an approved employer-owned posting."""

    return await service.open_posting(db, current_user, posting_id)

"""Student saved-posting routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.auth.dependencies import get_current_user
from backend.app.modules.auth.models import User
from backend.app.modules.saved_internships.schemas.saved import SavedInternshipResponse
from backend.app.modules.saved_internships.services import saved as service

router = APIRouter(tags=["saved-internships"])


@router.get("/", response_model=list[SavedInternshipResponse])
async def list_saved_postings(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> list[dict[str, object]]:
    """List the current student's bookmarks and live availability flags."""

    return await service.list_saved(db, current_user)


@router.post(
    "/{posting_id}",
    response_model=SavedInternshipResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_saved_posting(
    posting_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> dict[str, object]:
    """Bookmark an approved internship posting."""

    return await service.add_saved(db, current_user, posting_id)


@router.delete("/{posting_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_saved_posting(
    posting_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_async_db)],
) -> Response:
    """Remove a bookmark owned by the current student."""

    await service.remove_saved(db, current_user, posting_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

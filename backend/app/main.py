
"""FastAPI application entry point."""

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import get_settings
from backend.app.db.base import import_all_models
from backend.app.db.session import get_async_db
from backend.app.modules.auth.router import router as auth_router
from backend.app.modules.applications.router import router as applications_router
from backend.app.modules.approvals.routers.approvals import router as approvals_router
from backend.app.modules.ai.router import router as ai_router
from backend.app.modules.interviews.routers.interviews import router as interviews_router
from backend.app.modules.internship_postings.routers.postings import router as postings_router
from backend.app.modules.notifications.routers.notifications import router as notifications_router
from backend.app.modules.profiles.routers.profiles import router as profiles_router
from backend.app.modules.saved_internships.routers.saved import router as saved_router
from backend.app.schemas.health import HealthResponse, ReadinessResponse

settings = get_settings()
import_all_models()

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/v1/auth")
app.include_router(ai_router, prefix="/api/v1/ai")
app.include_router(applications_router, prefix="/api/v1/applications")
app.include_router(profiles_router, prefix="/api/v1/profiles")
app.include_router(approvals_router, prefix="/api/v1/approvals")
app.include_router(postings_router, prefix="/api/v1/postings")
app.include_router(saved_router, prefix="/api/v1/saved")
app.include_router(interviews_router, prefix="/api/v1/interviews")
app.include_router(notifications_router, prefix="/api/v1/notifications")


@app.get("/health", response_model=HealthResponse, tags=["system"])
def health() -> HealthResponse:
    """Report that the API process is alive."""

    return HealthResponse(status="healthy")


@app.get(
    "/ready",
    response_model=ReadinessResponse,
    tags=["system"],
    responses={
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "description": "Database connectivity is unavailable",
        }
    },
)
async def ready(db: AsyncSession = Depends(get_async_db)) -> ReadinessResponse:
    """Verify database connectivity before reporting the service ready."""

    try:
        await db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable",
        ) from exc

    return ReadinessResponse(status="ready", database="connected")

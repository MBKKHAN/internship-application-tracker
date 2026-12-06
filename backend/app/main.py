"""FastAPI application entry point."""

from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.app.core.config import get_settings
from backend.app.db.session import get_db
from backend.app.db.base import Base
from backend.app.db.session import engine
from backend.app.modules.auth.router import router as auth_router
from backend.app.modules.applications.router import router as applications_router
from backend.app.schemas.health import HealthResponse, ReadinessResponse

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Initialize the SQLAlchemy metadata for the one-command SQLite stack."""

    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router, prefix="/api/v1/auth")
app.include_router(applications_router, prefix="/api/v1/applications")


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
def ready(db: Session = Depends(get_db)) -> ReadinessResponse:
    """Verify database connectivity before reporting the service ready."""

    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable",
        ) from exc

    return ReadinessResponse(status="ready", database="connected")

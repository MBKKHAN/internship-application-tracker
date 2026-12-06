"""CRUD and status routes for company profiles and applications."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.db.session import get_db
from backend.app.modules.applications.models import (
    ALLOWED_STATUS_TRANSITIONS,
    Application,
    ApplicationStatus,
    CompanyProfile,
)
from backend.app.modules.applications.schemas import (
    ApplicationCreate,
    ApplicationResponse,
    ApplicationStatusUpdate,
    ApplicationUpdate,
    CompanyCreate,
    CompanyResponse,
    CompanyUpdate,
)
from backend.app.modules.auth.dependencies import get_current_user
from backend.app.modules.auth.models import User

router = APIRouter(tags=["applications"])


@router.post("/companies", response_model=CompanyResponse, status_code=201)
def create_company(
    payload: CompanyCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> CompanyProfile:
    """Create a company profile, or return an existing exact-name match."""

    name = payload.name.strip()
    existing = db.scalar(select(CompanyProfile).where(CompanyProfile.name == name))
    if existing is not None:
        return existing

    company = CompanyProfile(
        name=name,
        website=payload.website,
        location=payload.location,
    )
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


@router.get("/companies", response_model=list[CompanyResponse])
def list_companies(
    search: str | None = Query(default=None, max_length=200),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[CompanyProfile]:
    """Lookup companies, optionally filtering by a case-insensitive name substring."""

    query = select(CompanyProfile)
    if search:
        query = query.where(CompanyProfile.name.ilike(f"%{search.strip()}%"))
    query = query.order_by(CompanyProfile.name)
    return list(db.scalars(query).all())


@router.patch("/companies/{company_id}", response_model=CompanyResponse)
def update_company(
    company_id: int,
    payload: CompanyUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> CompanyProfile:
    """Update a company profile."""

    company = db.get(CompanyProfile, company_id)
    if company is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company not found",
        )
    changes = payload.model_dump(exclude_unset=True)
    if "name" in changes and changes["name"] is not None:
        name = changes["name"].strip()
        if not name:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Company name cannot be empty",
            )
        duplicate = db.scalar(
            select(CompanyProfile).where(
                CompanyProfile.name == name,
                CompanyProfile.id != company_id,
            )
        )
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A company with this name already exists",
            )
        changes["name"] = name
    for field, value in changes.items():
        setattr(company, field, value)
    db.commit()
    db.refresh(company)
    return company


def _owned_application(
    application_id: int,
    current_user: User,
    db: Session,
) -> Application:
    """Fetch an application and enforce authenticated ownership."""

    application = db.get(Application, application_id)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    if application.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not own this application",
        )
    return application


@router.post("/", response_model=ApplicationResponse, status_code=201)
def create_application(
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Create an application owned by the current user."""

    if payload.company_id is not None:
        company = db.get(CompanyProfile, payload.company_id)
        if company is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found",
            )

    application = Application(
        user_id=current_user.id,
        company_id=payload.company_id,
        role=payload.role.strip(),
        status=payload.status,
        notes=payload.notes,
        location=payload.location,
        salary=payload.salary,
        link=payload.link,
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


@router.get("/", response_model=list[ApplicationResponse])
def list_applications(
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    company_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Application]:
    """List only applications owned by the current user."""

    query = select(Application).where(Application.user_id == current_user.id)
    if status_filter is not None:
        query = query.where(Application.status == status_filter)
    if company_id is not None:
        query = query.where(Application.company_id == company_id)
    query = query.order_by(Application.created_at.desc(), Application.id.desc())
    return list(db.scalars(query).all())


@router.get("/{application_id}", response_model=ApplicationResponse)
def get_application(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Read one application owned by the current user."""

    return _owned_application(application_id, current_user, db)


@router.patch("/{application_id}", response_model=ApplicationResponse)
def update_application(
    application_id: int,
    payload: ApplicationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Update editable fields on an owned application."""

    application = _owned_application(application_id, current_user, db)
    changes = payload.model_dump(exclude_unset=True)
    if "company_id" in changes and changes["company_id"] is not None:
        if db.get(CompanyProfile, changes["company_id"]) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Company not found",
            )
    for field, value in changes.items():
        setattr(application, field, value.strip() if field == "role" and value else value)
    db.commit()
    db.refresh(application)
    return application


@router.patch("/{application_id}/status", response_model=ApplicationResponse)
def transition_application_status(
    application_id: int,
    payload: ApplicationStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Apply an explicit allowed status transition."""

    application = _owned_application(application_id, current_user, db)
    if payload.status == application.status:
        return application
    if payload.status not in ALLOWED_STATUS_TRANSITIONS[application.status]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot transition from {application.status.value} to {payload.status.value}",
        )
    application.status = payload.status
    db.commit()
    db.refresh(application)
    return application


@router.delete("/{application_id}", status_code=204)
def delete_application(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    """Delete an application owned by the current user."""

    application = _owned_application(application_id, current_user, db)
    db.delete(application)
    db.commit()

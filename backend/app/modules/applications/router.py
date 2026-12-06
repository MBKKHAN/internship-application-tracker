"""Async CRUD and status routes for company profiles and applications."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.session import get_async_db
from backend.app.modules.applications.models import Application, ApplicationStatus
from backend.app.modules.applications.schemas import (
    ApplicationCreate,
    ApplicationResponse,
    ApplicationStatusUpdate,
    ApplicationUpdate,
    CompanyCreate,
    CompanyResponse,
    CompanyUpdate,
)
from backend.app.modules.applications.services import (
    create_student_application,
    transition_application,
)
from backend.app.modules.auth.dependencies import get_current_user
from backend.app.modules.auth.models import User
from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.internship_postings.models import InternshipPosting
from backend.app.modules.profiles.services.profiles import (
    reset_company_profile_review_if_details_changed,
)
from backend.app.modules.users.models import UserRole

router = APIRouter(tags=["applications"])


@router.post("/companies", response_model=CompanyResponse, status_code=201)
async def create_company(
    payload: CompanyCreate,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> CompanyProfile:
    """Create a company profile or return an existing exact-name match."""

    name = payload.name.strip()
    existing = await db.scalar(select(CompanyProfile).where(CompanyProfile.name == name))
    if existing is not None:
        return existing
    company = CompanyProfile(
        name=name,
        website=payload.website,
        location=payload.location,
        owner_user_id=current_user.id,
    )
    db.add(company)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A company with this name already exists",
        ) from exc
    await db.refresh(company)
    return company


@router.get("/companies", response_model=list[CompanyResponse])
async def list_companies(
    search: str | None = Query(default=None, max_length=200),
    db: AsyncSession = Depends(get_async_db),
    _: User = Depends(get_current_user),
) -> list[CompanyProfile]:
    """Lookup companies, optionally filtering by a case-insensitive name substring."""

    query = select(CompanyProfile)
    if search:
        query = query.where(CompanyProfile.name.ilike(f"%{search.strip()}%"))
    query = query.order_by(CompanyProfile.name)
    result = await db.scalars(query)
    return list(result.all())


@router.patch("/companies/{company_id}", response_model=CompanyResponse)
async def update_company(
    company_id: int,
    payload: CompanyUpdate,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> CompanyProfile:
    """Update an owned company profile or act as a placement officer."""

    company = await db.get(CompanyProfile, company_id)
    if company is None:
        raise HTTPException(status_code=404, detail="Company not found")
    if current_user.role not in {UserRole.EMPLOYER, UserRole.PLACEMENT_OFFICER}:
        raise HTTPException(status_code=403, detail="Only employers may manage company profiles")
    if current_user.role is UserRole.EMPLOYER and company.owner_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not manage this company")
    changes = payload.model_dump(exclude_unset=True)
    if "name" in changes and changes["name"] is not None:
        name = changes["name"].strip()
        if not name:
            raise HTTPException(status_code=422, detail="Company name cannot be empty")
        duplicate = await db.scalar(
            select(CompanyProfile).where(
                CompanyProfile.name == name,
                CompanyProfile.id != company_id,
            )
        )
        if duplicate is not None:
            raise HTTPException(status_code=409, detail="A company with this name already exists")
        changes["name"] = name
    reset_company_profile_review_if_details_changed(company, changes)
    for field, value in changes.items():
        setattr(company, field, value)
    await db.commit()
    await db.refresh(company)
    return company


async def _owned_application(
    application_id: int,
    current_user: User,
    db: AsyncSession,
) -> Application:
    """Fetch an application and enforce student/employer/placement ownership."""

    application = await db.get(Application, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")
    if current_user.role is UserRole.PLACEMENT_OFFICER:
        return application
    if current_user.role is UserRole.STUDENT and application.student_id == current_user.id:
        return application
    if current_user.role is UserRole.EMPLOYER and application.posting_id is not None:
        posting = await db.get(InternshipPosting, application.posting_id)
        company = await db.get(CompanyProfile, posting.company_id) if posting else None
        if company is not None and company.owner_user_id == current_user.id:
            return application
    raise HTTPException(status_code=403, detail="You do not have access to this application")


@router.post("/", response_model=ApplicationResponse, status_code=201)
async def create_application(
    payload: ApplicationCreate,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Create an application owned by the current student."""

    return await create_student_application(
        db,
        current_user,
        role=payload.role,
        status_value=payload.status,
        posting_id=payload.posting_id,
        company_id=payload.company_id,
        location=payload.location,
        salary=float(payload.salary) if payload.salary is not None else None,
        link=payload.link,
        notes=payload.notes,
    )


@router.get("/", response_model=list[ApplicationResponse])
async def list_applications(
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    company_id: int | None = Query(default=None),
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> list[Application]:
    """List applications visible to the authenticated role and owner."""

    query = select(Application)
    if current_user.role is UserRole.STUDENT:
        query = query.where(Application.student_id == current_user.id)
    elif current_user.role is UserRole.EMPLOYER:
        query = query.join(
            InternshipPosting,
            Application.posting_id == InternshipPosting.id,
        ).join(
            CompanyProfile,
            InternshipPosting.company_id == CompanyProfile.id,
        ).where(CompanyProfile.owner_user_id == current_user.id)
    if status_filter is not None:
        query = query.where(Application.status == status_filter)
    if company_id is not None:
        query = query.where(Application.company_id == company_id)
    query = query.order_by(Application.created_at.desc(), Application.id.desc())
    result = await db.scalars(query)
    return list(result.all())


@router.get("/{application_id}", response_model=ApplicationResponse)
async def get_application(
    application_id: int,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Read an application visible to the authenticated user."""

    return await _owned_application(application_id, current_user, db)


@router.patch("/{application_id}", response_model=ApplicationResponse)
async def update_application(
    application_id: int,
    payload: ApplicationUpdate,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Update editable fields on an owned application."""

    application = await _owned_application(application_id, current_user, db)
    if current_user.role is UserRole.EMPLOYER:
        raise HTTPException(status_code=403, detail="Employers cannot edit student application details")
    changes = payload.model_dump(exclude_unset=True)
    if "company_id" in changes and changes["company_id"] is not None:
        if await db.get(CompanyProfile, changes["company_id"]) is None:
            raise HTTPException(status_code=404, detail="Company not found")
    for field, value in changes.items():
        setattr(application, field, value.strip() if field == "role" and value else value)
    await db.commit()
    await db.refresh(application)
    return application


@router.patch("/{application_id}/status", response_model=ApplicationResponse)
async def transition_application_status(
    application_id: int,
    payload: ApplicationStatusUpdate,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Apply a validated transition and append immutable audit history."""

    application = await _owned_application(application_id, current_user, db)
    return await transition_application(
        db,
        application,
        current_user,
        payload.status,
        feedback=payload.feedback,
        rejection_reason=payload.rejection_reason,
    )


@router.delete("/{application_id}", status_code=204)
async def delete_application(
    application_id: int,
    db: AsyncSession = Depends(get_async_db),
    current_user: User = Depends(get_current_user),
) -> None:
    """Delete an application that has no append-only status history."""

    application = await _owned_application(application_id, current_user, db)
    if current_user.role is UserRole.EMPLOYER:
        raise HTTPException(status_code=403, detail="Employers cannot delete student applications")
    await db.delete(application)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Applications with status history cannot be deleted",
        ) from exc

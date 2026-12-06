"""Profile authorization, validation, and persistence services."""

from collections.abc import Mapping

from fastapi import HTTPException, status
from pydantic import AnyHttpUrl
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.modules.companies.models import (
    CompanyApprovalStatus,
    CompanyProfile,
)
from backend.app.modules.profiles.repositories.profiles import (
    get_company_profile,
    get_company_profiles_for_owner,
    get_student_profile,
    persist_company_profile,
    persist_student_profile,
)
from backend.app.modules.student_profiles.models import StudentProfile
from backend.app.modules.users.models import User, UserRole

_COMPANY_REVIEWED_FIELDS = {
    "company_name": "name",
    "name": "name",
    "industry": "industry",
    "website": "website",
    "location": "location",
}


def _require_role(user: User, role: UserRole) -> None:
    """Reject callers who do not have the required domain role."""

    if user.role is not role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"{role.value.title().replace('_', ' ')} role required",
        )


def _url_text(value: object) -> str | None:
    """Convert validated URL values to the database's string representation."""

    if value is None:
        return None
    if isinstance(value, AnyHttpUrl):
        return str(value)
    if isinstance(value, str):
        return value
    raise TypeError("Profile URLs must be validated URL strings")


def reset_company_profile_review_if_details_changed(
    profile: CompanyProfile,
    changes: Mapping[str, object],
) -> None:
    """Return edited reviewed company details to the pending approval queue."""

    details_changed = any(
        getattr(profile, model_field) != value
        for field, value in changes.items()
        if (model_field := _COMPANY_REVIEWED_FIELDS.get(field)) is not None
    )
    if details_changed and profile.approval_status is not CompanyApprovalStatus.PENDING:
        profile.approval_status = CompanyApprovalStatus.PENDING
        profile.review_notes = None
        profile.reviewed_by_user_id = None
        profile.reviewed_at = None


async def read_student_profile(db: AsyncSession, user: User) -> StudentProfile:
    """Return the caller's profile, without permitting cross-user lookups."""

    _require_role(user, UserRole.STUDENT)
    profile = await get_student_profile(db, user.id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Student profile not found")
    return profile


async def save_student_profile(
    db: AsyncSession,
    user: User,
    fields: Mapping[str, object],
) -> StudentProfile:
    """Create or update only the caller's live profile, never application snapshots."""

    _require_role(user, UserRole.STUDENT)
    profile = await get_student_profile(db, user.id)
    if profile is None:
        profile = StudentProfile(user_id=user.id)
        db.add(profile)

    for field, value in fields.items():
        if field == "skills_json" and value is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="skills_json cannot be null",
            )
        if field == "portfolio_url":
            value = _url_text(value)
        setattr(profile, field, value)

    try:
        return await persist_student_profile(db, profile)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Student profile conflicts with an existing profile",
        ) from exc


async def list_owned_company_profiles(
    db: AsyncSession,
    user: User,
) -> list[CompanyProfile]:
    """List company profiles belonging to the authenticated employer."""

    _require_role(user, UserRole.EMPLOYER)
    return await get_company_profiles_for_owner(db, user.id)


async def create_company_profile(
    db: AsyncSession,
    user: User,
    fields: Mapping[str, object],
) -> CompanyProfile:
    """Create a company profile owned by the authenticated employer."""

    _require_role(user, UserRole.EMPLOYER)
    company_name = str(fields["company_name"]).strip()
    if not company_name:
        raise HTTPException(status_code=422, detail="Company name cannot be empty")
    profile = CompanyProfile(
        name=company_name,
        industry=fields.get("industry"),
        website=_url_text(fields.get("website")),
        location=fields.get("location"),
        description=fields.get("description"),
        owner_user_id=user.id,
        approval_status=CompanyApprovalStatus.PENDING,
    )
    try:
        return await persist_company_profile(db, profile)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A company profile with this name already exists",
        ) from exc


async def read_owned_company_profile(
    db: AsyncSession,
    user: User,
    company_id: int,
    *,
    for_update: bool = False,
) -> CompanyProfile:
    """Return one company only when it belongs to the authenticated employer."""

    _require_role(user, UserRole.EMPLOYER)
    profile = await get_company_profile(db, company_id, for_update=for_update)
    if profile is None or profile.owner_user_id != user.id:
        raise HTTPException(status_code=404, detail="Company profile not found")
    return profile


async def update_company_profile(
    db: AsyncSession,
    user: User,
    company_id: int,
    fields: Mapping[str, object],
) -> CompanyProfile:
    """Update an owned profile and require fresh approval after key-detail changes."""

    profile = await read_owned_company_profile(db, user, company_id, for_update=True)
    changes: dict[str, object] = dict(fields)
    normalized_fields: dict[str, object] = dict(fields)
    if "company_name" in changes:
        company_name = changes.pop("company_name")
        if company_name is None or not str(company_name).strip():
            raise HTTPException(status_code=422, detail="Company name cannot be empty")
        changes["name"] = str(company_name).strip()
        normalized_fields["company_name"] = changes["name"]
    if "website" in changes:
        changes["website"] = _url_text(changes["website"])
        normalized_fields["website"] = changes["website"]

    reset_company_profile_review_if_details_changed(profile, normalized_fields)
    for field, value in changes.items():
        setattr(profile, field, value)

    try:
        return await persist_company_profile(db, profile)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A company profile with this name already exists",
        ) from exc

"""Focused API coverage for student/employer profiles and officer approvals."""

import asyncio

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.modules.applications.models import Application
from backend.app.modules.auth.models import User
from backend.app.modules.auth.passwords import hash_password
from backend.app.modules.auth.tokens import create_access_token
from backend.app.modules.companies.models import (
    CompanyApprovalStatus,
    CompanyProfile,
)
from backend.app.modules.internship_postings.models import (
    InternshipPosting,
    PostingStatus,
)
from backend.app.modules.student_profiles.models import StudentProfile
from backend.app.modules.users.models import UserRole


def _create_user(
    database: async_sessionmaker[AsyncSession],
    email: str,
    role: UserRole,
) -> User:
    async def create() -> User:
        async with database() as db:
            user = User(
                email=email,
                hashed_password=hash_password("profile-test-password"),
                full_name=email.split("@", maxsplit=1)[0].title(),
                role=role,
                is_active=True,
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)
            return user

    return asyncio.run(create())


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def test_student_profile_updates_do_not_change_frozen_application_snapshot(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    student = _create_user(test_database, "student@example.test", UserRole.STUDENT)
    headers = _headers(student)

    profile = client.put(
        "/api/v1/profiles/students/me",
        headers=headers,
        json={
            "university_id": "U-001",
            "department": "Computer Science",
            "graduation_year": 2027,
            "skills_json": ["Python"],
            "cv_summary": "Backend developer",
            "portfolio_url": "https://portfolio.example.test",
        },
    )
    assert profile.status_code == 200
    assert profile.json()["university_id"] == "U-001"
    assert profile.json()["department"] == "Computer Science"

    created = client.post(
        "/api/v1/applications/",
        headers=headers,
        json={"role": "Backend Intern"},
    )
    assert created.status_code == 201
    application_id = created.json()["id"]

    changed = client.put(
        "/api/v1/profiles/students/me",
        headers=headers,
        json={"skills_json": ["Rust"], "cv_summary": "Updated live profile"},
    )
    assert changed.status_code == 200

    async def read_records() -> tuple[dict[str, object], list[str]]:
        async with test_database() as db:
            application = await db.get(Application, application_id)
            profile_record = await db.get(StudentProfile, student.id)
            assert application is not None
            assert profile_record is not None
            return application.cv_snapshot_json, profile_record.skills_json

    snapshot, skills = asyncio.run(read_records())
    assert snapshot["skills"] == ["Python"]
    assert snapshot["cv_summary"] == "Backend developer"
    assert skills == ["Rust"]


def test_company_profile_ownership_and_reapproval_after_key_detail_change(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    employer = _create_user(test_database, "employer@example.test", UserRole.EMPLOYER)
    other_employer = _create_user(test_database, "other@example.test", UserRole.EMPLOYER)
    student = _create_user(test_database, "student@example.test", UserRole.STUDENT)
    officer = _create_user(test_database, "officer@example.test", UserRole.PLACEMENT_OFFICER)

    created = client.post(
        "/api/v1/profiles/companies",
        headers=_headers(employer),
        json={
            "company_name": "Northstar Labs",
            "industry": "Technology",
            "website": "https://northstar.example.test",
            "location": "Karachi",
        },
    )
    assert created.status_code == 201
    company_id = created.json()["id"]
    assert created.json()["approval_status"] == "PENDING"
    assert client.get(
        "/api/v1/profiles/companies",
        headers=_headers(other_employer),
    ).json() == []
    assert client.patch(
        f"/api/v1/profiles/companies/{company_id}",
        headers=_headers(other_employer),
        json={"location": "Lahore"},
    ).status_code == 404
    assert client.get(
        "/api/v1/profiles/companies",
        headers=_headers(student),
    ).status_code == 403
    assert client.get(
        "/api/v1/profiles/students/me",
        headers=_headers(employer),
    ).status_code == 403
    assert client.patch(
        f"/api/v1/applications/companies/{company_id}",
        headers=_headers(student),
        json={"location": "Unauthorized"},
    ).status_code == 403

    approved = client.post(
        f"/api/v1/approvals/companies/{company_id}/review",
        headers=_headers(officer),
        json={"decision": "approve", "review_notes": "Verified registration"},
    )
    assert approved.status_code == 200
    assert approved.json()["approval_status"] == "APPROVED"
    assert approved.json()["reviewed_by_user_id"] == officer.id
    assert approved.json()["reviewed_at"] is not None
    assert approved.json()["review_notes"] == "Verified registration"

    reviewed_queue = client.get(
        "/api/v1/approvals/companies",
        headers=_headers(officer),
        params={"queue": "reviewed"},
    )
    assert [item["id"] for item in reviewed_queue.json()] == [company_id]

    legacy_update = client.patch(
        f"/api/v1/applications/companies/{company_id}",
        headers=_headers(employer),
        json={"location": "Lahore"},
    )
    assert legacy_update.status_code == 200

    async def read_company_status() -> CompanyApprovalStatus:
        async with test_database() as db:
            profile = await db.get(CompanyProfile, company_id)
            assert profile is not None
            return profile.approval_status

    assert asyncio.run(read_company_status()) is CompanyApprovalStatus.PENDING

    approved_again = client.post(
        f"/api/v1/approvals/companies/{company_id}/review",
        headers=_headers(officer),
        json={"decision": "approve", "review_notes": "Verified updated details"},
    )
    assert approved_again.status_code == 200

    changed = client.patch(
        f"/api/v1/profiles/companies/{company_id}",
        headers=_headers(employer),
        json={"industry": "Research"},
    )
    assert changed.status_code == 200
    assert changed.json()["approval_status"] == "PENDING"
    assert changed.json()["review_notes"] is None
    assert changed.json()["reviewed_by_user_id"] is None
    assert changed.json()["reviewed_at"] is None


@pytest.mark.parametrize(
    ("role", "authorization"),
    [
        (UserRole.STUDENT, "authenticated"),
        (UserRole.EMPLOYER, "authenticated"),
        (None, "missing"),
    ],
)
def test_approval_routes_are_for_officers_only(
    role: UserRole | None,
    authorization: str,
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    headers: dict[str, str] = {}
    if role is not None:
        user = _create_user(
            test_database,
            f"{role.value.lower()}-forbidden@example.test",
            role,
        )
        headers = _headers(user)
    if authorization == "missing":
        headers = {}

    response = client.get("/api/v1/approvals/postings", headers=headers)
    assert response.status_code == 403


def test_officer_can_reject_company_and_approve_posting_with_audit_metadata(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    employer = _create_user(test_database, "employer@example.test", UserRole.EMPLOYER)
    officer = _create_user(test_database, "officer@example.test", UserRole.PLACEMENT_OFFICER)

    company = client.post(
        "/api/v1/profiles/companies",
        headers=_headers(employer),
        json={"company_name": "Approval Co"},
    )
    assert company.status_code == 201
    company_id = company.json()["id"]

    async def add_posting() -> int:
        async with test_database() as db:
            record = CompanyProfile(
                name="Posting Co",
                owner_user_id=employer.id,
                approval_status=CompanyApprovalStatus.APPROVED,
            )
            db.add(record)
            await db.flush()
            posting = InternshipPosting(
                company_id=record.id,
                created_by_user_id=employer.id,
                title="Data Intern",
                description="Work with data",
                openings=2,
                status=PostingStatus.PENDING,
            )
            db.add(posting)
            await db.commit()
            await db.refresh(posting)
            return posting.id

    posting_id = asyncio.run(add_posting())
    pending_companies = client.get(
        "/api/v1/approvals/companies",
        headers=_headers(officer),
    )
    assert [item["id"] for item in pending_companies.json()] == [company_id]
    pending_postings = client.get(
        "/api/v1/approvals/postings",
        headers=_headers(officer),
    )
    assert [item["id"] for item in pending_postings.json()] == [posting_id]

    rejected_company = client.post(
        f"/api/v1/approvals/companies/{company_id}/review",
        headers=_headers(officer),
        json={"decision": "reject", "review_notes": "Missing registration document"},
    )
    assert rejected_company.status_code == 200
    assert rejected_company.json()["approval_status"] == "REJECTED"

    approved_posting = client.post(
        f"/api/v1/approvals/postings/{posting_id}/review",
        headers=_headers(officer),
        json={"decision": "approve", "review_notes": "Posting verified"},
    )
    assert approved_posting.status_code == 200
    assert approved_posting.json()["status"] == "APPROVED"
    assert approved_posting.json()["reviewed_by_user_id"] == officer.id
    assert approved_posting.json()["reviewed_at"] is not None
    assert approved_posting.json()["review_notes"] == "Posting verified"

    async def verify_review_state() -> tuple[CompanyApprovalStatus, PostingStatus]:
        async with test_database() as db:
            company_record = await db.get(CompanyProfile, company_id)
            posting_record = await db.get(InternshipPosting, posting_id)
            assert company_record is not None
            assert posting_record is not None
            return company_record.approval_status, posting_record.status

    assert asyncio.run(verify_review_state()) == (
        CompanyApprovalStatus.REJECTED,
        PostingStatus.APPROVED,
    )

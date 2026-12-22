"""Public Placement Officer registration and approval workflow tests."""

import asyncio

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.modules.auth.models import User
from backend.app.modules.auth.passwords import hash_password
from backend.app.modules.auth.tokens import create_access_token
from backend.app.modules.companies.models import CompanyApprovalStatus, CompanyProfile
from backend.app.modules.internship_postings.models import (
    InternshipPosting,
    PostingStatus,
)
from backend.app.modules.notifications.models import Notification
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
                hashed_password=hash_password("officer-test-password"),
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


def _register_officer(client: TestClient, email: str) -> dict[str, object]:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "secure-officer-password",
            "full_name": "New Officer",
            "role": "placement_officer",
        },
    )
    assert response.status_code == 201
    return response.json()


def test_officer_registration_is_pending_and_notifies_active_officers(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    active_officer = _create_user(
        test_database,
        "active-officer@example.test",
        UserRole.PLACEMENT_OFFICER,
    )

    registered = _register_officer(client, "new-officer@example.test")
    assert registered["role"] == "PLACEMENT_OFFICER"
    assert registered["officer_approval_status"] == "pending"

    async def read_notifications() -> list[Notification]:
        async with test_database() as db:
            result = await db.scalars(
                select(Notification).where(Notification.user_id == active_officer.id)
            )
            return list(result.all())

    notifications = asyncio.run(read_notifications())
    assert len(notifications) == 1
    assert notifications[0].title == "New Placement Officer Request"
    assert notifications[0].body == (
        "New Officer (new-officer@example.test) requested Placement Officer access."
    )


def test_pending_officer_cannot_access_approval_apis_but_can_read_own_status(
    client: TestClient,
) -> None:
    registered = _register_officer(client, "pending-officer@example.test")
    headers = {
        "Authorization": f"Bearer {create_access_token(str(registered['id']))}"
    }

    for path in ("/api/v1/approvals/companies", "/api/v1/approvals/officers"):
        response = client.get(path, headers=headers)
        assert response.status_code == 403
        assert response.json()["detail"] == (
            "Placement officer account is pending approval."
        )

    own_profile = client.get("/api/v1/auth/me", headers=headers)
    assert own_profile.status_code == 200
    assert own_profile.json()["officer_approval_status"] == "pending"


def test_active_officer_can_review_requests_and_cannot_review_self(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    active_officer = _create_user(
        test_database,
        "reviewer@example.test",
        UserRole.PLACEMENT_OFFICER,
    )
    registered = _register_officer(client, "candidate@example.test")

    self_review = client.post(
        f"/api/v1/approvals/officers/{active_officer.id}/review",
        headers=_headers(active_officer),
        json={"decision": "approved"},
    )
    assert self_review.status_code == 400

    queue = client.get(
        "/api/v1/approvals/officers",
        headers=_headers(active_officer),
    )
    assert queue.status_code == 200
    assert queue.json()[0]["id"] == registered["id"]
    assert queue.json()[0]["officer_approval_status"] == "pending"

    reviewed = client.post(
        f"/api/v1/approvals/officers/{registered['id']}/review",
        headers=_headers(active_officer),
        json={"decision": "approved", "review_notes": "Identity confirmed"},
    )
    assert reviewed.status_code == 200
    assert reviewed.json()["officer_approval_status"] == "approved"

    candidate_headers = {
        "Authorization": f"Bearer {create_access_token(str(registered['id']))}"
    }
    own_profile = client.get("/api/v1/auth/me", headers=candidate_headers)
    assert own_profile.status_code == 200
    assert own_profile.json()["officer_approval_status"] == "approved"

    async def read_candidate_notifications() -> list[Notification]:
        async with test_database() as db:
            result = await db.scalars(
                select(Notification).where(Notification.user_id == registered["id"])
            )
            return list(result.all())

    notifications = asyncio.run(read_candidate_notifications())
    assert len(notifications) == 1
    assert notifications[0].title == "Placement Officer Access Approved"
    assert "Identity confirmed" in notifications[0].body


def test_active_officer_can_reject_request_and_rejected_account_is_blocked(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    active_officer = _create_user(
        test_database,
        "rejector@example.test",
        UserRole.PLACEMENT_OFFICER,
    )
    registered = _register_officer(client, "rejected-candidate@example.test")
    rejected = client.post(
        f"/api/v1/approvals/officers/{registered['id']}/review",
        headers=_headers(active_officer),
        json={"decision": "rejected", "review_notes": "Unable to verify identity"},
    )
    assert rejected.status_code == 200
    assert rejected.json()["officer_approval_status"] == "rejected"

    candidate_headers = {
        "Authorization": f"Bearer {create_access_token(str(registered['id']))}"
    }
    own_profile = client.get("/api/v1/auth/me", headers=candidate_headers)
    assert own_profile.status_code == 200
    assert own_profile.json()["officer_approval_status"] == "rejected"
    assert client.get(
        "/api/v1/approvals/officers",
        headers=candidate_headers,
    ).status_code == 403

    async def read_candidate_notifications() -> list[Notification]:
        async with test_database() as db:
            result = await db.scalars(
                select(Notification).where(Notification.user_id == registered["id"])
            )
            return list(result.all())

    notifications = asyncio.run(read_candidate_notifications())
    assert len(notifications) == 1
    assert notifications[0].title == "Placement Officer Request Rejected"
    assert "Unable to verify identity" in notifications[0].body


def test_approved_officer_can_review_companies_and_postings(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    approver = _create_user(
        test_database,
        "approver@example.test",
        UserRole.PLACEMENT_OFFICER,
    )
    registered = _register_officer(client, "new-reviewer@example.test")
    grant = client.post(
        f"/api/v1/approvals/officers/{registered['id']}/review",
        headers=_headers(approver),
        json={"decision": "approved"},
    )
    assert grant.status_code == 200
    new_officer_headers = {
        "Authorization": f"Bearer {create_access_token(str(registered['id']))}"
    }

    employer = _create_user(
        test_database,
        "employer@example.test",
        UserRole.EMPLOYER,
    )
    company = client.post(
        "/api/v1/profiles/companies",
        headers=_headers(employer),
        json={"company_name": "New Company"},
    )
    assert company.status_code == 201
    company_review = client.post(
        f"/api/v1/approvals/companies/{company.json()['id']}/review",
        headers=new_officer_headers,
        json={"decision": "approve"},
    )
    assert company_review.status_code == 200
    assert company_review.json()["approval_status"] == "APPROVED"

    async def add_posting() -> int:
        async with test_database() as db:
            company_record = CompanyProfile(
                name="Posting Company",
                owner_user_id=employer.id,
                approval_status=CompanyApprovalStatus.APPROVED,
            )
            db.add(company_record)
            await db.flush()
            posting = InternshipPosting(
                company_id=company_record.id,
                created_by_user_id=employer.id,
                title="Software Intern",
                description="Work with the engineering team.",
                openings=1,
                status=PostingStatus.PENDING,
            )
            db.add(posting)
            await db.commit()
            await db.refresh(posting)
            return posting.id

    posting_id = asyncio.run(add_posting())
    posting_review = client.post(
        f"/api/v1/approvals/postings/{posting_id}/review",
        headers=new_officer_headers,
        json={"decision": "approve"},
    )
    assert posting_review.status_code == 200
    assert posting_review.json()["status"] == "APPROVED"

"""Regression tests for the async application and company routes."""

import asyncio

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.modules.auth.models import User
from backend.app.modules.auth.passwords import hash_password
from backend.app.modules.auth.tokens import create_access_token
from backend.app.modules.users.models import UserRole


def create_user(
    test_database: async_sessionmaker[AsyncSession],
    email: str,
) -> User:
    """Create one student user using the test database."""

    async def insert_user() -> User:
        async with test_database() as db:
            user = User(
                email=email,
                hashed_password=hash_password("secure-password"),
                full_name=email.split("@")[0].title(),
                role=UserRole.STUDENT,
                is_active=True,
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)
            return user

    return asyncio.run(insert_user())


def auth_headers(user: User) -> dict[str, str]:
    """Build bearer headers for a test user."""

    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def test_company_creation_lookup_and_application_crud(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    user = create_user(test_database, "student@example.com")
    headers = auth_headers(user)

    company = client.post(
        "/api/v1/applications/companies",
        headers=headers,
        json={"name": "Acme Labs", "website": "https://acme.example", "location": "Remote"},
    )
    assert company.status_code == 201
    company_id = company.json()["id"]
    lookup = client.get(
        "/api/v1/applications/companies",
        headers=headers,
        params={"search": "Acme"},
    )
    assert lookup.status_code == 200
    assert [item["name"] for item in lookup.json()] == ["Acme Labs"]

    created = client.post(
        "/api/v1/applications/",
        headers=headers,
        json={
            "role": "Software Engineering Intern",
            "company_id": company_id,
            "status": "saved",
            "location": "Karachi",
            "salary": "50000",
            "link": "https://jobs.example/1",
            "notes": "Referral from professor",
        },
    )
    assert created.status_code == 201
    application_id = created.json()["id"]
    assert created.json()["user_id"] == user.id

    fetched = client.get(f"/api/v1/applications/{application_id}", headers=headers)
    assert fetched.status_code == 200
    assert fetched.json()["role"] == "Software Engineering Intern"

    updated = client.patch(
        f"/api/v1/applications/{application_id}",
        headers=headers,
        json={"role": "Backend Engineering Intern", "notes": "Updated note"},
    )
    assert updated.status_code == 200
    assert updated.json()["role"] == "Backend Engineering Intern"
    deleted = client.delete(f"/api/v1/applications/{application_id}", headers=headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/applications/{application_id}", headers=headers).status_code == 404


def test_status_transition_and_immutable_audit_history(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    user = create_user(test_database, "student@example.com")
    headers = auth_headers(user)
    created = client.post(
        "/api/v1/applications/",
        headers=headers,
        json={"role": "Intern", "status": "saved"},
    )
    application_id = created.json()["id"]
    valid = client.patch(
        f"/api/v1/applications/{application_id}/status",
        headers=headers,
        json={"status": "applied"},
    )
    assert valid.status_code == 200
    assert valid.json()["status"] == "applied"
    invalid = client.patch(
        f"/api/v1/applications/{application_id}/status",
        headers=headers,
        json={"status": "offer"},
    )
    assert invalid.status_code == 409

    async def verify_history() -> int:
        from backend.app.modules.application_status_history.models import ApplicationStatusHistory

        async with test_database() as db:
            return await db.scalar(
                select(ApplicationStatusHistory.id).where(
                    ApplicationStatusHistory.application_id == application_id
                )
            )

    assert asyncio.run(verify_history()) is not None
    assert client.delete(
        f"/api/v1/applications/{application_id}",
        headers=headers,
    ).status_code == 409


def test_status_and_company_filters(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    user = create_user(test_database, "student@example.com")
    headers = auth_headers(user)
    company = client.post(
        "/api/v1/applications/companies",
        headers=headers,
        json={"name": "Filter Co"},
    )
    company_id = company.json()["id"]
    client.post(
        "/api/v1/applications/",
        headers=headers,
        json={"role": "Applied Role", "company_id": company_id, "status": "applied"},
    )
    client.post(
        "/api/v1/applications/",
        headers=headers,
        json={"role": "Saved Role", "status": "saved"},
    )

    applied = client.get(
        "/api/v1/applications/",
        headers=headers,
        params={"status": "applied"},
    )
    assert applied.status_code == 200
    assert len(applied.json()) == 1
    filtered = client.get(
        "/api/v1/applications/",
        headers=headers,
        params={"company_id": company_id},
    )
    assert filtered.status_code == 200
    assert len(filtered.json()) == 1


@pytest.mark.parametrize("operation", ["read", "update", "delete", "status"])
def test_cross_user_isolation(
    operation: str,
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    user_a = create_user(test_database, "a@example.com")
    user_b = create_user(test_database, "b@example.com")
    created = client.post(
        "/api/v1/applications/",
        headers=auth_headers(user_a),
        json={"role": "Private Role", "status": "saved"},
    )
    application_id = created.json()["id"]
    headers_b = auth_headers(user_b)

    if operation == "read":
        response = client.get(f"/api/v1/applications/{application_id}", headers=headers_b)
    elif operation == "update":
        response = client.patch(
            f"/api/v1/applications/{application_id}",
            headers=headers_b,
            json={"role": "Hijacked"},
        )
    elif operation == "delete":
        response = client.delete(f"/api/v1/applications/{application_id}", headers=headers_b)
    else:
        response = client.patch(
            f"/api/v1/applications/{application_id}/status",
            headers=headers_b,
            json={"status": "applied"},
        )

    assert response.status_code == 403

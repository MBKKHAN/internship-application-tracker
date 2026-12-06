"""Focused tests for Module B3 companies and internship applications."""

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.db.base import Base
from backend.app.db.session import get_db
from backend.app.main import app
from backend.app.modules.auth.passwords import hash_password
from backend.app.modules.auth.models import User
from backend.app.modules.auth.tokens import create_access_token


@pytest.fixture
def test_db() -> Generator[tuple[sessionmaker[Session], object], None, None]:
    """Create an isolated database containing auth and application tables."""

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    session_factory = sessionmaker(
        bind=engine,
        autoflush=False,
        expire_on_commit=False,
    )
    yield session_factory, engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture
def client(
    test_db: tuple[sessionmaker[Session], object],
) -> Generator[TestClient, None, None]:
    """Provide a TestClient and isolated database."""

    session_factory = test_db[0]

    def override_get_db() -> Generator[Session, None, None]:
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def create_user(
    test_db: tuple[sessionmaker[Session], object],
    email: str,
) -> User:
    """Create a user directly and return it with an assigned ID."""

    session_factory = test_db[0]
    with session_factory() as db:
        user = User(
            email=email,
            hashed_password=hash_password("secure-password"),
            full_name=email.split("@")[0].title(),
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user


def auth_headers(user: User) -> dict[str, str]:
    """Build bearer headers for a test user."""

    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def test_company_creation_lookup_and_application_crud(
    client: TestClient,
    test_db: tuple[sessionmaker[Session], object],
) -> None:
    user = create_user(test_db, "student@example.com")
    headers = auth_headers(user)

    company = client.post(
        "/api/v1/applications/companies",
        headers=headers,
        json={
            "name": "Acme Labs",
            "website": "https://acme.example",
            "location": "Remote",
        },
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
    assert created.json()["status"] == "saved"

    fetched = client.get(
        f"/api/v1/applications/{application_id}",
        headers=headers,
    )
    assert fetched.status_code == 200
    assert fetched.json()["role"] == "Software Engineering Intern"

    updated = client.patch(
        f"/api/v1/applications/{application_id}",
        headers=headers,
        json={"role": "Backend Engineering Intern", "notes": "Updated note"},
    )
    assert updated.status_code == 200
    assert updated.json()["role"] == "Backend Engineering Intern"
    assert updated.json()["notes"] == "Updated note"

    deleted = client.delete(
        f"/api/v1/applications/{application_id}",
        headers=headers,
    )
    assert deleted.status_code == 204
    assert client.get(
        f"/api/v1/applications/{application_id}",
        headers=headers,
    ).status_code == 404


def test_status_transitions_allow_valid_and_reject_invalid(
    client: TestClient,
    test_db: tuple[sessionmaker[Session], object],
) -> None:
    user = create_user(test_db, "student@example.com")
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


def test_status_filter_and_company_filter(
    client: TestClient,
    test_db: tuple[sessionmaker[Session], object],
) -> None:
    user = create_user(test_db, "student@example.com")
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
    assert applied.json()[0]["role"] == "Applied Role"

    filtered = client.get(
        "/api/v1/applications/",
        headers=headers,
        params={"company_id": company_id},
    )
    assert filtered.status_code == 200
    assert len(filtered.json()) == 1
    assert filtered.json()[0]["company_id"] == company_id


@pytest.mark.parametrize("operation", ["read", "update", "delete", "status"])
def test_cross_user_isolation(
    operation: str,
    client: TestClient,
    test_db: tuple[sessionmaker[Session], object],
) -> None:
    user_a = create_user(test_db, "a@example.com")
    user_b = create_user(test_db, "b@example.com")
    headers_a = auth_headers(user_a)
    headers_b = auth_headers(user_b)

    created = client.post(
        "/api/v1/applications/",
        headers=headers_a,
        json={"role": "Private Role", "status": "saved"},
    )
    application_id = created.json()["id"]

    if operation == "read":
        response = client.get(
            f"/api/v1/applications/{application_id}",
            headers=headers_b,
        )
    elif operation == "update":
        response = client.patch(
            f"/api/v1/applications/{application_id}",
            headers=headers_b,
            json={"role": "Hijacked"},
        )
    elif operation == "delete":
        response = client.delete(
            f"/api/v1/applications/{application_id}",
            headers=headers_b,
        )
    else:
        response = client.patch(
            f"/api/v1/applications/{application_id}/status",
            headers=headers_b,
            json={"status": "applied"},
        )

    assert response.status_code in {403, 404}

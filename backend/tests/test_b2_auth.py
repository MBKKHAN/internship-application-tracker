"""Focused tests for Module B2 authentication and user foundation."""

from collections.abc import Generator
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.db.base import Base
from backend.app.db.session import get_db
from backend.app.main import app
from backend.app.modules.auth.models import User
from backend.app.modules.auth.tokens import create_access_token


@pytest.fixture
def test_db() -> Generator[tuple[sessionmaker[Session], object], None, None]:
    """Create an isolated SQLite database for each auth test."""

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
    """Provide a TestClient with an isolated database session."""

    session_factory = test_db[0]

    def override_get_db() -> Generator[Session, None, None]:
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_register_creates_user_without_exposing_password(
    client: TestClient,
) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "Student@Example.com",
            "password": "secure-password",
            "full_name": "Student One",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "student@example.com"
    assert body["full_name"] == "Student One"
    assert body["is_active"] is True
    assert "hashed_password" not in body
    assert "password" not in body


def test_register_rejects_duplicate_email(client: TestClient) -> None:
    payload = {
        "email": "student@example.com",
        "password": "secure-password",
        "full_name": "Student One",
    }
    first = client.post("/api/v1/auth/register", json=payload)
    duplicate = client.post("/api/v1/auth/register", json=payload)

    assert first.status_code == 201
    assert duplicate.status_code == 409
    assert duplicate.json() == {"detail": "Email is already registered"}


def test_login_succeeds_with_valid_credentials(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "student@example.com",
            "password": "secure-password",
            "full_name": "Student One",
        },
    )

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "student@example.com",
            "password": "secure-password",
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str)
    assert body["access_token"]


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("student@example.com", "wrong-password"),
        ("missing@example.com", "secure-password"),
    ],
)
def test_login_fails_with_generic_401(
    client: TestClient,
    email: str,
    password: str,
) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "student@example.com",
            "password": "secure-password",
            "full_name": "Student One",
        },
    )

    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid email or password"}


def test_me_accepts_valid_bearer_token(client: TestClient) -> None:
    registered = client.post(
        "/api/v1/auth/register",
        json={
            "email": "student@example.com",
            "password": "secure-password",
            "full_name": "Student One",
        },
    )
    login = client.post(
        "/api/v1/auth/login",
        json={
            "email": "student@example.com",
            "password": "secure-password",
        },
    )

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
    )

    assert registered.status_code == 201
    assert response.status_code == 200
    assert response.json()["email"] == "student@example.com"


def test_me_rejects_missing_token(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401


def test_me_rejects_invalid_token(client: TestClient) -> None:
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-valid-token"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Invalid or missing authentication token"
    }


def test_me_rejects_expired_token(client: TestClient) -> None:
    expired_token = create_access_token("1", expires_delta=timedelta(seconds=-1))

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Invalid or missing authentication token"
    }

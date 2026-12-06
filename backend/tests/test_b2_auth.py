"""Focused tests for async authentication and role foundation."""

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from backend.app.modules.auth.tokens import create_access_token


def test_register_creates_student_without_exposing_password(client: TestClient) -> None:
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
    assert body["role"] == "STUDENT"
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
        json={"email": "student@example.com", "password": "secure-password"},
    )

    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["access_token"]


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
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "student@example.com",
            "password": "secure-password",
            "full_name": "Student One",
        },
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@example.com", "password": "secure-password"},
    )
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
    )

    assert response.status_code == 200
    assert response.json()["email"] == "student@example.com"


def test_me_rejects_missing_token(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401


def test_me_rejects_invalid_token(client: TestClient) -> None:
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-valid-token"},
    )
    assert response.status_code == 401


def test_me_rejects_expired_token(client: TestClient) -> None:
    expired_token = create_access_token("1", expires_delta=timedelta(seconds=-1))
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert response.status_code == 401

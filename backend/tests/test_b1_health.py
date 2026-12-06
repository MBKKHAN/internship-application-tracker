"""Focused tests for Module B1 configuration, database, and endpoints."""

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from backend.app.db.session import SessionLocal, engine
from backend.app.main import app
from backend.app.main import get_db


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    """Provide a real database session for Module B1 tests."""

    with SessionLocal() as session:
        yield session


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    """Provide a TestClient with a real database session override."""

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_health_endpoint_returns_healthy(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_ready_endpoint_verifies_real_database(client: TestClient) -> None:
    with engine.connect() as connection:
        assert connection.execute(text("SELECT 1")).scalar_one() == 1

    response = client.get("/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ready", "database": "connected"}


def test_ready_returns_503_when_database_is_unreachable(
    db_session: Session,
) -> None:
    class UnreachableSession:
        def execute(self, statement: object) -> None:
            raise OperationalError(
                statement=str(statement),
                params=None,
                orig=ConnectionError("database is unreachable"),
            )

    def override_get_db() -> Generator[UnreachableSession, None, None]:
        yield UnreachableSession()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            response = test_client.get("/ready")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}

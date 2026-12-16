"""Health and async database readiness tests."""

from collections.abc import AsyncIterator

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.db.session import get_async_db
from backend.app.main import app


def test_health_endpoint_returns_healthy(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_ready_endpoint_verifies_database(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    async def verify_connection() -> int:
        async with test_database() as db:
            result = await db.execute(text("SELECT 1"))
            return result.scalar_one()

    import asyncio

    assert asyncio.run(verify_connection()) == 1
    response = client.get("/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ready", "database": "connected"}


def test_ready_returns_503_when_database_is_unreachable() -> None:
    class UnreachableSession:
        async def execute(self, statement: object) -> None:
            raise OperationalError(
                statement=str(statement),
                params=None,
                orig=ConnectionError("database is unreachable"),
            )

    async def override_get_async_db() -> AsyncIterator[UnreachableSession]:
        yield UnreachableSession()

    app.dependency_overrides[get_async_db] = override_get_async_db
    try:
        with TestClient(app) as test_client:
            response = test_client.get("/ready")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}

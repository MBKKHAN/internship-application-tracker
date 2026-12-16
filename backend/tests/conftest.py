"""Shared async database and FastAPI fixtures."""

import asyncio
from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.engine.interfaces import DBAPIConnection
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.ext.asyncio.engine import AsyncEngine
from sqlalchemy.pool import ConnectionPoolEntry, NullPool

from backend.app.db.base import Base, import_all_models
from backend.app.db.session import get_async_db
from backend.app.main import app

import_all_models()


@pytest.fixture
def test_database(tmp_path: Path) -> Iterator[async_sessionmaker[AsyncSession]]:
    """Provide an isolated file-backed async SQLite database."""

    database_path = tmp_path / "test.sqlite"
    test_engine: AsyncEngine = create_async_engine(
        f"sqlite+aiosqlite:///{database_path}",
        poolclass=NullPool,
    )

    @event.listens_for(test_engine.sync_engine, "connect")
    def enable_foreign_keys(
        dbapi_connection: DBAPIConnection,
        _connection_record: ConnectionPoolEntry,
    ) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
    session_factory = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    async def create_schema() -> None:
        async with test_engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    asyncio.run(create_schema())
    yield session_factory

    async def dispose() -> None:
        async with test_engine.begin() as connection:
            await connection.run_sync(Base.metadata.drop_all)
        await test_engine.dispose()

    asyncio.run(dispose())


@pytest.fixture
def client(
    test_database: async_sessionmaker[AsyncSession],
) -> Iterator[TestClient]:
    """Provide a TestClient that uses the isolated async database."""

    async def override_get_async_db() -> AsyncIterator[AsyncSession]:
        async with test_database() as session:
            yield session

    app.dependency_overrides[get_async_db] = override_get_async_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

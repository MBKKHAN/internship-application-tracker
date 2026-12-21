"""Focused API coverage for persisted in-app notifications."""

import asyncio

from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.modules.auth.models import User
from backend.app.modules.auth.passwords import hash_password
from backend.app.modules.auth.tokens import create_access_token
from backend.app.modules.notifications.models import Notification
from backend.app.modules.users.models import UserRole


def _create_user(
    database: async_sessionmaker[AsyncSession],
    email: str,
    role: UserRole = UserRole.STUDENT,
) -> User:
    async def create() -> User:
        async with database() as db:
            user = User(
                email=email,
                hashed_password=hash_password("notification-test-password"),
                full_name=email.split("@", maxsplit=1)[0].title(),
                role=role,
                is_active=True,
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)
            return user

    return asyncio.run(create())


def _create_notification(
    database: async_sessionmaker[AsyncSession],
    user: User,
    title: str,
) -> Notification:
    async def create() -> Notification:
        async with database() as db:
            notification = Notification(
                user_id=user.id,
                title=title,
                body=f"{title} body",
            )
            db.add(notification)
            await db.commit()
            await db.refresh(notification)
            return notification

    return asyncio.run(create())


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def test_notification_requests_require_authentication(client: TestClient) -> None:
    assert client.get("/api/v1/notifications/").status_code == 401
    assert client.post("/api/v1/notifications/read-all", json={}).status_code == 401


def test_notification_list_is_user_scoped_and_cross_user_read_returns_404(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    user_a = _create_user(test_database, "notification-a@example.test")
    user_b = _create_user(test_database, "notification-b@example.test")
    notification_a = _create_notification(test_database, user_a, "A notification")
    notification_b = _create_notification(test_database, user_b, "B notification")

    response = client.get("/api/v1/notifications/", headers=_headers(user_a))
    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == [notification_a.id]
    assert all(item["title"] != notification_b.title for item in response.json())

    cross_user_read = client.post(
        f"/api/v1/notifications/{notification_b.id}/read",
        headers=_headers(user_a),
        json={},
    )
    assert cross_user_read.status_code == 404


def test_mark_notification_read_updates_read_state(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    user = _create_user(test_database, "single-read@example.test")
    notification = _create_notification(test_database, user, "Read one")

    response = client.post(
        f"/api/v1/notifications/{notification.id}/read",
        headers=_headers(user),
        json={},
    )

    assert response.status_code == 200
    assert response.json()["id"] == notification.id
    assert response.json()["read_at"] is not None


def test_mark_all_notifications_read_marks_only_current_users_unread(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    user = _create_user(test_database, "read-all@example.test")
    other = _create_user(test_database, "read-all-other@example.test")
    _create_notification(test_database, user, "Unread one")
    _create_notification(test_database, user, "Unread two")
    other_notification = _create_notification(test_database, other, "Other unread")

    response = client.post(
        "/api/v1/notifications/read-all",
        headers=_headers(user),
        json={},
    )

    assert response.status_code == 200
    assert response.json()["updated"] == 2

    remaining = client.get("/api/v1/notifications/", headers=_headers(user))
    assert remaining.status_code == 200
    assert len(remaining.json()) == 2
    assert all(item["read_at"] is not None for item in remaining.json())

    other_remaining = client.get(
        "/api/v1/notifications/",
        headers=_headers(other),
    )
    assert other_remaining.status_code == 200
    assert [item["id"] for item in other_remaining.json()] == [other_notification.id]
    assert other_remaining.json()[0]["read_at"] is None

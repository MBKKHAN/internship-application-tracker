"""Focused API coverage for postings, saved items, and interview history."""

import asyncio
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.modules.applications.models import Application, ApplicationStatus
from backend.app.modules.auth.models import User
from backend.app.modules.auth.passwords import hash_password
from backend.app.modules.auth.tokens import create_access_token
from backend.app.modules.companies.models import CompanyApprovalStatus, CompanyProfile
from backend.app.modules.internship_postings.models import InternshipPosting, PostingStatus
from backend.app.modules.users.models import UserRole


def _create_world(
    database: async_sessionmaker[AsyncSession],
    suffix: str,
) -> dict[str, int]:
    """Create isolated users, a company, and optionally an application."""

    async def create() -> dict[str, int]:
        async with database() as db:
            employer = User(
                email=f"employer-{suffix}@example.test",
                hashed_password=hash_password("test-password"),
                full_name="Employer",
                role=UserRole.EMPLOYER,
            )
            other_employer = User(
                email=f"other-{suffix}@example.test",
                hashed_password=hash_password("test-password"),
                full_name="Other Employer",
                role=UserRole.EMPLOYER,
            )
            student = User(
                email=f"student-{suffix}@example.test",
                hashed_password=hash_password("test-password"),
                full_name="Student",
                role=UserRole.STUDENT,
            )
            other_student = User(
                email=f"other-student-{suffix}@example.test",
                hashed_password=hash_password("test-password"),
                full_name="Other Student",
                role=UserRole.STUDENT,
            )
            officer = User(
                email=f"officer-{suffix}@example.test",
                hashed_password=hash_password("test-password"),
                full_name="Officer",
                role=UserRole.PLACEMENT_OFFICER,
            )
            db.add_all([employer, other_employer, student, other_student, officer])
            await db.flush()
            company = CompanyProfile(
                name=f"Company {suffix}",
                owner_user_id=employer.id,
                approval_status=CompanyApprovalStatus.APPROVED,
            )
            db.add(company)
            await db.flush()
            posting = InternshipPosting(
                company_id=company.id,
                created_by_user_id=employer.id,
                title="Software Intern",
                description="Work on product features",
                requirements_json=["Python"],
                location="Karachi",
                openings=1,
                deadline_at=datetime.now(timezone.utc) + timedelta(days=5),
                category="Engineering",
                work_mode="Hybrid",
                status=PostingStatus.APPROVED,
                is_open=True,
            )
            db.add(posting)
            await db.flush()
            application = Application(
                student_id=student.id,
                posting_id=posting.id,
                company_id=company.id,
                role=posting.title,
                status=ApplicationStatus.APPLIED,
                cv_snapshot_json={},
            )
            db.add(application)
            await db.commit()
            return {
                "employer": employer.id,
                "other_employer": other_employer.id,
                "student": student.id,
                "other_student": other_student.id,
                "officer": officer.id,
                "company": company.id,
                "posting": posting.id,
                "application": application.id,
            }

    return asyncio.run(create())


def _headers(user_id: int) -> dict[str, str]:
    """Create bearer headers for a persisted test account."""

    return {"Authorization": f"Bearer {create_access_token(str(user_id))}"}


def test_employer_posting_submission_approval_search_and_reapproval(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    world = _create_world(test_database, "postings")
    employer_headers = _headers(world["employer"])
    student_headers = _headers(world["student"])
    officer_headers = _headers(world["officer"])

    created = client.post(
        "/api/v1/postings/",
        headers=employer_headers,
        json={
            "company_id": world["company"],
            "title": "Data Intern",
            "description": "Analyze datasets",
            "requirements_json": ["SQL"],
            "location": "Lahore",
            "total_seats": 3,
            "work_mode": "Remote",
            "category": "Data",
        },
    )
    assert created.status_code == 201
    posting_id = created.json()["id"]
    assert created.json()["approval_status"] == "PENDING"
    assert created.json()["is_open"] is False

    assert client.patch(
        f"/api/v1/postings/{posting_id}",
        headers=_headers(world["other_employer"]),
        json={"title": "Unauthorized"},
    ).status_code == 404
    visible_before_approval = client.get(
        "/api/v1/postings/", headers=student_headers
    ).json()
    assert posting_id not in {item["id"] for item in visible_before_approval}

    approved = client.post(
        f"/api/v1/approvals/postings/{posting_id}/review",
        headers=officer_headers,
        json={"decision": "approve", "review_notes": "Verified"},
    )
    assert approved.status_code == 200
    mine = client.get("/api/v1/postings/mine", headers=employer_headers)
    assert mine.status_code == 200
    approved_posting = next(item for item in mine.json() if item["id"] == posting_id)
    assert approved_posting["is_open"] is True
    assert approved_posting["can_apply"] is True

    filtered = client.get(
        "/api/v1/postings/",
        headers=student_headers,
        params={"category": "data", "work_mode": "remote", "location": "lahore"},
    )
    assert filtered.status_code == 200
    assert [item["id"] for item in filtered.json()] == [posting_id]
    assert filtered.json()[0]["company_name"] == f"Company postings"

    changed = client.patch(
        f"/api/v1/postings/{posting_id}",
        headers=employer_headers,
        json={"description": "Updated role details"},
    )
    assert changed.status_code == 200
    assert changed.json()["approval_status"] == "PENDING"
    assert changed.json()["is_open"] is False


def test_saved_postings_keep_closed_expired_and_full_items_visible(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    world = _create_world(test_database, "saved")
    student_headers = _headers(world["student"])
    employer_headers = _headers(world["employer"])

    full = client.post(
        f"/api/v1/saved/{world['posting']}",
        headers=student_headers,
    )
    assert full.status_code == 201
    assert full.json()["can_apply"] is False
    assert full.json()["remaining_seats"] == 0
    assert client.post(
        f"/api/v1/saved/{world['posting']}",
        headers=student_headers,
    ).status_code == 409

    async def create_expired() -> int:
        async with test_database() as db:
            posting = InternshipPosting(
                company_id=world["company"],
                created_by_user_id=world["employer"],
                title="Expired Internship",
                description="Past deadline",
                openings=2,
                deadline_at=datetime.now(timezone.utc) - timedelta(days=1),
                status=PostingStatus.APPROVED,
                is_open=True,
            )
            db.add(posting)
            await db.commit()
            await db.refresh(posting)
            return posting.id

    expired_id = asyncio.run(create_expired())
    expired = client.post(f"/api/v1/saved/{expired_id}", headers=student_headers)
    assert expired.status_code == 201
    assert expired.json()["is_expired"] is True
    assert expired.json()["can_apply"] is False

    closed = client.post(
        f"/api/v1/postings/{world['posting']}/close",
        headers=employer_headers,
    )
    assert closed.status_code == 200
    assert closed.json()["is_open"] is False
    saved = client.get("/api/v1/saved/", headers=student_headers)
    assert saved.status_code == 200
    closed_item = next(item for item in saved.json() if item["posting_id"] == world["posting"])
    assert closed_item["is_open"] is False
    assert closed_item["can_apply"] is False

    assert client.delete(
        f"/api/v1/saved/{world['posting']}",
        headers=_headers(world["other_student"]),
    ).status_code == 404
    assert client.post(
        f"/api/v1/saved/{expired_id}",
        headers=employer_headers,
    ).status_code == 403
    assert client.delete(
        f"/api/v1/saved/{world['posting']}",
        headers=student_headers,
    ).status_code == 204


def test_interview_reschedule_and_cancel_preserve_history_and_ownership(
    client: TestClient,
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    world = _create_world(test_database, "interviews")
    employer_headers = _headers(world["employer"])
    student_headers = _headers(world["student"])
    scheduled_at = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    created = client.post(
        f"/api/v1/interviews/applications/{world['application']}",
        headers=employer_headers,
        json={
            "scheduled_at": scheduled_at,
            "mode_or_link": "https://meet.example.test/first",
            "meeting_notes": "Prepare a portfolio",
        },
    )
    assert created.status_code == 201
    first_id = created.json()["id"]
    assert created.json()["status"] == "SCHEDULED"

    assert client.post(
        f"/api/v1/interviews/{first_id}/cancel",
        headers=_headers(world["other_employer"]),
    ).status_code == 404
    assert client.post(
        f"/api/v1/interviews/applications/{world['application']}",
        headers=student_headers,
        json={"scheduled_at": scheduled_at, "mode_or_link": "Room 1"},
    ).status_code == 403

    replacement = client.post(
        f"/api/v1/interviews/{first_id}/reschedule",
        headers=employer_headers,
        json={
            "scheduled_at": (datetime.now(timezone.utc) + timedelta(days=3)).isoformat(),
            "mode_or_link": "Room 2",
            "meeting_notes": "Bring a notebook",
        },
    )
    assert replacement.status_code == 200
    replacement_id = replacement.json()["id"]
    assert replacement_id != first_id
    assert replacement.json()["status"] == "SCHEDULED"

    history = client.get(
        f"/api/v1/interviews/applications/{world['application']}",
        headers=student_headers,
    )
    assert history.status_code == 200
    assert [item["id"] for item in history.json()] == [first_id, replacement_id]
    assert [item["status"] for item in history.json()] == ["CANCELLED", "SCHEDULED"]

    cancelled = client.post(
        f"/api/v1/interviews/{replacement_id}/cancel",
        headers=employer_headers,
    )
    assert cancelled.status_code == 200
    history = client.get(
        f"/api/v1/interviews/applications/{world['application']}",
        headers=student_headers,
    )
    assert len(history.json()) == 2
    assert all(item["status"] == "CANCELLED" for item in history.json())

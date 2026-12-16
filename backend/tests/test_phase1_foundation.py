"""Focused tests for the canonical v2.1 foundation and business rules."""

import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from backend.app.cli.seed_officer import provision_officer
from backend.app.core.config import Settings
from backend.app.modules.application_status_history.models import ApplicationStatusHistory
from backend.app.modules.applications.models import Application, ApplicationStatus
from backend.app.modules.applications.services import (
    approve_posting,
    create_student_application,
    transition_application,
)
from backend.app.modules.auth.passwords import hash_password
from backend.app.modules.companies.models import CompanyProfile
from backend.app.modules.employer_feedback.models import EmployerFeedback
from backend.app.modules.internship_postings.models import InternshipPosting, PostingStatus
from backend.app.modules.users.models import User, UserRole


def _new_user(email: str, role: UserRole = UserRole.STUDENT) -> User:
    return User(
        email=email,
        hashed_password=hash_password("phase1-test-password"),
        full_name=email.split("@", maxsplit=1)[0].title(),
        role=role,
        is_active=True,
    )


def test_settings_normalize_database_urls_and_gate_ai() -> None:
    assert (
        Settings(database_url="postgresql://db.example/tracker").async_database_url
        == "postgresql+asyncpg://db.example/tracker"
    )
    assert (
        Settings(database_url="postgresql+asyncpg://db.example/tracker").async_database_url
        == "postgresql+asyncpg://db.example/tracker"
    )
    assert (
        Settings(database_url="sqlite:///./tracker.db").async_database_url
        == "sqlite+aiosqlite:///./tracker.db"
    )
    assert Settings().ai_enabled is False
    assert Settings(ai_api_key="configured").ai_enabled is True
    with pytest.raises(ValueError, match="DATABASE_URL"):
        Settings(database_url="mysql://db.example/tracker").async_database_url


def test_reapply_after_withdrawal_and_frozen_snapshot(
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    async def scenario() -> None:
        async with test_database() as db:
            student = _new_user("student@example.test")
            employer = _new_user("employer@example.test", UserRole.EMPLOYER)
            db.add_all([student, employer])
            await db.flush()
            company = CompanyProfile(name="Canonical Co", owner_user_id=employer.id)
            db.add(company)
            await db.flush()
            posting = InternshipPosting(
                company_id=company.id,
                created_by_user_id=employer.id,
                title="Software Intern",
                description="Build software",
                openings=2,
                status=PostingStatus.APPROVED,
                is_open=True,
            )
            db.add(posting)
            await db.commit()
            await db.refresh(student)
            await db.refresh(posting)

            first = await create_student_application(
                db,
                student,
                role=None,
                status_value=ApplicationStatus.APPLIED,
                posting_id=posting.id,
                company_id=None,
                location=None,
                salary=None,
                link=None,
                notes=None,
            )
            with pytest.raises(HTTPException) as duplicate:
                await create_student_application(
                    db,
                    student,
                    role=None,
                    status_value=ApplicationStatus.APPLIED,
                    posting_id=posting.id,
                    company_id=None,
                    location=None,
                    salary=None,
                    link=None,
                    notes=None,
                )
            assert duplicate.value.status_code == 409

            await transition_application(
                db,
                first,
                student,
                ApplicationStatus.WITHDRAWN,
            )
            replacement = await create_student_application(
                db,
                student,
                role=None,
                status_value=ApplicationStatus.APPLIED,
                posting_id=posting.id,
                company_id=None,
                location=None,
                salary=None,
                link=None,
                notes=None,
            )
            assert replacement.id != first.id

            replacement.cv_snapshot_json = {
                **replacement.cv_snapshot_json,
                "full_name": "Changed after submission",
            }
            with pytest.raises(ValueError, match="immutable"):
                await db.commit()
            await db.rollback()

    asyncio.run(scenario())


def test_posting_approval_deadline_and_seat_capacity(
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    async def scenario() -> None:
        async with test_database() as db:
            officer = _new_user("officer@example.test", UserRole.PLACEMENT_OFFICER)
            employer = _new_user("employer@example.test", UserRole.EMPLOYER)
            student_one = _new_user("one@example.test")
            student_two = _new_user("two@example.test")
            db.add_all([officer, employer, student_one, student_two])
            await db.flush()
            company = CompanyProfile(name="Capacity Co", owner_user_id=employer.id)
            db.add(company)
            await db.flush()
            pending = InternshipPosting(
                company_id=company.id,
                created_by_user_id=employer.id,
                title="Pending Role",
                description="Pending approval",
                openings=1,
                status=PostingStatus.PENDING,
            )
            expired = InternshipPosting(
                company_id=company.id,
                created_by_user_id=employer.id,
                title="Expired Role",
                description="Past deadline",
                openings=1,
                deadline_at=datetime.now(timezone.utc) - timedelta(days=1),
                status=PostingStatus.PENDING,
            )
            db.add_all([pending, expired])
            await db.commit()
            await db.refresh(pending)
            await db.refresh(expired)

            with pytest.raises(HTTPException) as forbidden:
                await approve_posting(db, pending.id, employer)
            assert forbidden.value.status_code == 403
            with pytest.raises(HTTPException) as rejected:
                await create_student_application(
                    db,
                    student_one,
                    role=None,
                    status_value=ApplicationStatus.APPLIED,
                    posting_id=pending.id,
                    company_id=None,
                    location=None,
                    salary=None,
                    link=None,
                    notes=None,
                )
            assert rejected.value.status_code == 409

            with pytest.raises(HTTPException, match="Expired"):
                await approve_posting(db, expired.id, officer)
            await approve_posting(db, pending.id, officer)

            await create_student_application(
                db,
                student_one,
                role=None,
                status_value=ApplicationStatus.APPLIED,
                posting_id=pending.id,
                company_id=None,
                location=None,
                salary=None,
                link=None,
                notes=None,
            )
            with pytest.raises(HTTPException, match="no remaining seats"):
                await create_student_application(
                    db,
                    student_two,
                    role=None,
                    status_value=ApplicationStatus.APPLIED,
                    posting_id=pending.id,
                    company_id=None,
                    location=None,
                    salary=None,
                    link=None,
                    notes=None,
                )

    asyncio.run(scenario())


def test_employer_rejection_feedback_is_optional_and_student_cannot_decide(
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    async def scenario() -> None:
        async with test_database() as db:
            student = _new_user("student@example.test")
            employer = _new_user("employer@example.test", UserRole.EMPLOYER)
            db.add_all([student, employer])
            await db.flush()
            company = CompanyProfile(name="Feedback Co", owner_user_id=employer.id)
            db.add(company)
            await db.flush()
            posting = InternshipPosting(
                company_id=company.id,
                created_by_user_id=employer.id,
                title="Intern",
                description="Role",
                openings=1,
                status=PostingStatus.APPROVED,
                is_open=True,
            )
            db.add(posting)
            await db.commit()
            await db.refresh(posting)

            application = await create_student_application(
                db,
                student,
                role=None,
                status_value=ApplicationStatus.APPLIED,
                posting_id=posting.id,
                company_id=None,
                location=None,
                salary=None,
                link=None,
                notes=None,
            )
            with pytest.raises(HTTPException) as forbidden:
                await transition_application(db, application, student, ApplicationStatus.INTERVIEW)
            assert forbidden.value.status_code == 403

            with pytest.raises(HTTPException) as forbidden:
                await transition_application(db, application, employer, ApplicationStatus.WITHDRAWN)
            assert forbidden.value.status_code == 403

            await transition_application(
                db,
                application,
                employer,
                ApplicationStatus.REJECTED,
            )
            feedback_count = await db.scalar(select(func.count(EmployerFeedback.application_id)))
            history_count = await db.scalar(select(func.count(ApplicationStatusHistory.id)))
            assert feedback_count == 0
            assert history_count == 1

    asyncio.run(scenario())


def test_seed_officer_is_idempotent_and_does_not_escalate_users(
    test_database: async_sessionmaker[AsyncSession],
) -> None:
    async def scenario() -> None:
        await provision_officer(
            " OFFICER@example.test ",
            "secure-officer-password",
            "Placement Officer",
            test_database,
        )
        await provision_officer(
            "officer@example.test",
            "updated-officer-password",
            "Updated Name",
            test_database,
        )
        async with test_database() as db:
            assert await db.scalar(select(func.count(User.id))) == 1
            officer = await db.scalar(select(User))
            assert officer is not None
            assert officer.role is UserRole.PLACEMENT_OFFICER
            assert officer.full_name == "Updated Name"
            db.add(_new_user("student@example.test"))
            await db.commit()

        with pytest.raises(ValueError, match="non-officer"):
            await provision_officer(
                "student@example.test",
                "another-password",
                "Not an officer",
                test_database,
            )

    asyncio.run(scenario())

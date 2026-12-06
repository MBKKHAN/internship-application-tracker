"""Declarative base shared by every SQLAlchemy model."""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Foundational declarative base for future domain models."""


def import_all_models() -> None:
    """Import every model package so Alembic sees all mapped tables."""

    import backend.app.modules.application_status_history.models  # noqa: F401
    import backend.app.modules.applications.models  # noqa: F401
    import backend.app.modules.companies.models  # noqa: F401
    import backend.app.modules.employer_feedback.models  # noqa: F401
    import backend.app.modules.internship_postings.models  # noqa: F401
    import backend.app.modules.interviews.models  # noqa: F401
    import backend.app.modules.notifications.models  # noqa: F401
    import backend.app.modules.reminders.models  # noqa: F401
    import backend.app.modules.saved_internships.models  # noqa: F401
    import backend.app.modules.student_profiles.models  # noqa: F401
    import backend.app.modules.users.models  # noqa: F401

"""Stage the pre-Alembic B1-B3 schema before the canonical baseline.

Revision ID: 7f31c4a9d2e6
Revises:
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "7f31c4a9d2e6"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_LEGACY_TABLES = {
    "users": "_legacy_users",
    "company_profiles": "_legacy_company_profiles",
    "applications": "_legacy_applications",
}


def upgrade() -> None:
    """Rename only the recognized legacy core tables for a data-preserving rebuild."""

    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())
    core_tables = set(_LEGACY_TABLES)
    if not core_tables.issubset(tables):
        return

    user_columns = {column["name"] for column in inspector.get_columns("users")}
    application_columns = {
        column["name"] for column in inspector.get_columns("applications")
    }
    if "role" in user_columns or "student_id" in application_columns:
        return

    expected_columns = {
        "users": {
            "id",
            "email",
            "hashed_password",
            "full_name",
            "is_active",
            "created_at",
            "updated_at",
        },
        "company_profiles": {
            "id",
            "name",
            "website",
            "location",
            "created_at",
            "updated_at",
        },
        "applications": {
            "id",
            "user_id",
            "company_id",
            "role",
            "status",
            "notes",
            "location",
            "salary",
            "link",
            "created_at",
            "updated_at",
        },
    }
    for table, expected in expected_columns.items():
        actual = {column["name"] for column in inspector.get_columns(table)}
        if not expected.issubset(actual):
            raise RuntimeError(
                f"Cannot safely adopt legacy {table} table: "
                f"missing columns {sorted(expected - actual)}"
            )
        legacy_name = _LEGACY_TABLES[table]
        if legacy_name in tables:
            raise RuntimeError(
                f"Cannot safely adopt legacy schema: {legacy_name} already exists"
            )

    op.create_table(
        "_legacy_schema_adoption",
        sa.Column("id", sa.Integer(), primary_key=True),
    )
    op.execute(
        sa.text("INSERT INTO _legacy_schema_adoption (id) VALUES (1)")
    )
    for table in _LEGACY_TABLES:
        for index in inspector.get_indexes(table):
            if index["name"]:
                op.drop_index(index["name"], table_name=table)
    for table, legacy_name in _LEGACY_TABLES.items():
        op.rename_table(table, legacy_name)


def downgrade() -> None:
    """Leave the adopted schema intact; the canonical baseline owns its tables."""

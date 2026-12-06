"""Copy legacy B1-B3 records into the canonical v2.1 baseline.

Revision ID: c2a748f01e3b
Revises: b6bbaf08f53b
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c2a748f01e3b"
down_revision: Union[str, None] = "b6bbaf08f53b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Preserve legacy accounts, companies, and applications during schema adoption."""

    inspector = sa.inspect(op.get_bind())
    tables = set(inspector.get_table_names())
    if "_legacy_schema_adoption" not in tables:
        return
    expected_legacy_tables = {
        "_legacy_users",
        "_legacy_company_profiles",
        "_legacy_applications",
    }
    if not expected_legacy_tables.issubset(tables):
        raise RuntimeError("Legacy schema adoption is incomplete; refusing data migration")

    op.execute(
        sa.text(
            """
            INSERT INTO users
                (id, email, hashed_password, full_name, role, is_active, created_at, updated_at)
            SELECT id, email, hashed_password, full_name, 'STUDENT',
                   is_active, created_at, updated_at
            FROM _legacy_users
            WHERE true
            ON CONFLICT (id) DO NOTHING
            """
        )
    )
    op.execute(
        sa.text(
            """
            INSERT INTO company_profiles
                (id, name, website, location, description, owner_user_id,
                 created_at, updated_at)
            SELECT id, name, website, location, NULL, NULL,
                   created_at, updated_at
            FROM _legacy_company_profiles
            WHERE true
            ON CONFLICT (id) DO NOTHING
            """
        )
    )
    op.execute(
        sa.text(
            """
            INSERT INTO applications
                (id, student_id, posting_id, company_id, role, status,
                 cv_snapshot_json, notes, location, salary, link, created_at, updated_at)
            SELECT id, user_id, NULL, company_id, role, status,
                   '{}', notes, location, salary, link, created_at, updated_at
            FROM _legacy_applications
            WHERE true
            ON CONFLICT (id) DO NOTHING
            """
        )
    )

    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        for table in ("users", "company_profiles", "applications"):
            op.execute(
                sa.text(
                    "SELECT setval(pg_get_serial_sequence(:table_name, 'id'), "
                    f"COALESCE((SELECT MAX(id) FROM {table}), 1), "
                    f"EXISTS (SELECT 1 FROM {table}))"
                ).bindparams(table_name=table)
            )

    op.drop_table("_legacy_applications")
    op.drop_table("_legacy_company_profiles")
    op.drop_table("_legacy_users")
    op.drop_table("_legacy_schema_adoption")


def downgrade() -> None:
    """Keep adopted records in the canonical schema when downgrading to the baseline."""

"""add officer approval status

Revision ID: d3e2c73f8a14
Revises: a84f3c2d91b7
Create Date: 2026-12-22 13:46:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d3e2c73f8a14"
down_revision: Union[str, None] = "a84f3c2d91b7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "officer_approval_status",
            sa.String(length=20),
            nullable=False,
            server_default="approved",
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "officer_approval_status")

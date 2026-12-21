"""alter applications link to text

Revision ID: a84f3c2d91b7
Revises: 61b1aa7293c1
Create Date: 2026-12-22
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a84f3c2d91b7"
down_revision: Union[str, None] = "61b1aa7293c1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    if op.get_bind().dialect.name == "sqlite":
        with op.batch_alter_table("applications", schema=None) as batch_op:
            batch_op.alter_column(
                "link",
                existing_type=sa.String(length=500),
                type_=sa.Text(),
                existing_nullable=True,
            )
        return

    op.alter_column(
        "applications",
        "link",
        existing_type=sa.String(length=500),
        type_=sa.Text(),
        existing_nullable=True,
    )


def downgrade() -> None:
    if op.get_bind().dialect.name == "sqlite":
        with op.batch_alter_table("applications", schema=None) as batch_op:
            batch_op.alter_column(
                "link",
                existing_type=sa.Text(),
                type_=sa.String(length=500),
                existing_nullable=True,
            )
        return

    op.alter_column(
        "applications",
        "link",
        existing_type=sa.Text(),
        type_=sa.String(length=500),
        existing_nullable=True,
    )

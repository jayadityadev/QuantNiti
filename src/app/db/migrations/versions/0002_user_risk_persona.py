"""Users get a server-side onboarding risk persona.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-03

Additive only: one nullable column. The unused workspace-era tables are left as they are.
"""

import sqlalchemy as sa

from app.db.migrations.helpers import add_column_if_missing

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    add_column_if_missing("users", sa.Column("risk_persona", sa.String(32), nullable=True))

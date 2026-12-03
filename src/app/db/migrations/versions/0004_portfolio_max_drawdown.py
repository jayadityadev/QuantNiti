"""Portfolios persist their max drawdown.

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-03

Additive only: one nullable column. Existing rows keep NULL, which reads back as 0.0 exactly as
before; the value is filled the next time a portfolio is saved.
"""

import sqlalchemy as sa

from app.db.migrations.helpers import add_column_if_missing

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    add_column_if_missing("portfolios", sa.Column("max_drawdown_pct", sa.Float(), nullable=True))

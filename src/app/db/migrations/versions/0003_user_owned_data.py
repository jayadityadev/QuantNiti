"""User-owned data: portfolio and review ownership, alerts, push subscriptions, refresh tokens.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-03

Additive only. Existing portfolios and reviews keep every column and row; their new owner
column is NULL, which makes them unreachable through the API (no user owns them) without
deleting anything. New tables are created empty.
"""

import sqlalchemy as sa

from app.db.migrations.helpers import add_column_if_missing, create_table_if_missing

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def _user_fk() -> sa.ForeignKey:
    return sa.ForeignKey("users.id", ondelete="CASCADE")


def upgrade() -> None:
    add_column_if_missing(
        "portfolios", sa.Column("owner_id", sa.String(36), nullable=True), index=True, foreign_key="users.id"
    )
    add_column_if_missing(
        "reviews", sa.Column("author_id", sa.String(36), nullable=True), index=True, foreign_key="users.id"
    )
    create_table_if_missing(
        "alerts",
        sa.Column("id", sa.String(128), primary_key=True),
        sa.Column("user_id", sa.String(36), _user_fk(), nullable=False),
        sa.Column("type", sa.String(32), nullable=False),
        sa.Column("severity", sa.String(16), nullable=False),
        sa.Column("title", sa.String(256), nullable=False),
        sa.Column("message", sa.String(1024), nullable=False),
        sa.Column("timestamp", sa.String(40), nullable=False),
        sa.Column("symbol", sa.String(32), nullable=True),
        sa.Column("portfolio_id", sa.String(64), nullable=True),
        sa.Column("metric_value", sa.Float(), nullable=True),
        sa.Column("threshold_value", sa.Float(), nullable=True),
        sa.Column("trust_card_context", sa.String(1024), nullable=True),
        sa.Column("read", sa.Boolean(), nullable=False),
        indexes=[("ix_alerts_user_id", ["user_id"], False)],
    )
    create_table_if_missing(
        "push_subscriptions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.String(36), _user_fk(), nullable=False),
        sa.Column("endpoint", sa.String(2048), nullable=False),
        sa.Column("p256dh", sa.String(256), nullable=False),
        sa.Column("auth", sa.String(256), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        indexes=[("ix_push_subscriptions_user_id", ["user_id"], False)],
    )
    create_table_if_missing(
        "refresh_tokens",
        sa.Column("jti", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(36), _user_fk(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        indexes=[("ix_refresh_tokens_user_id", ["user_id"], False)],
    )

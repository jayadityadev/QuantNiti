"""Baseline: the tables QuantNiti created before Alembic existed.

Revision ID: 0001
Revises:
Create Date: 2026-12-03

Each table is created only if it is missing, so this one revision serves both an empty
database and one that `create_all` already filled (such as the production Neon database):
existing tables, columns and rows are never touched.
"""

from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _tz_datetime() -> sa.DateTime:
    return sa.DateTime(timezone=True)


def _create(name: str, *columns, indexes=()) -> None:
    """Create table `name` with its indexes unless the database already has it."""
    if sa.inspect(op.get_bind()).has_table(name):
        return
    op.create_table(name, *columns)
    for index_name, index_columns, unique in indexes:
        op.create_index(index_name, name, index_columns, unique=unique)


def upgrade() -> None:
    _create(
        "users",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(255), nullable=True),
        sa.Column("created_at", _tz_datetime(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        indexes=[("ix_users_email", ["email"], True)],
    )
    _create(
        "workspaces",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("created_at", _tz_datetime(), nullable=True),
        sa.Column("is_default", sa.Boolean(), nullable=False),
        indexes=[("ix_workspaces_user_id", ["user_id"], False)],
    )
    _create(
        "portfolio_baskets",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("workspace_id", sa.String(36), sa.ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("capital", sa.Float(), nullable=False),
        sa.Column("risk_persona", sa.String(50), nullable=False),
        sa.Column("created_at", _tz_datetime(), nullable=True),
        sa.Column("updated_at", _tz_datetime(), nullable=True),
        indexes=[("ix_portfolio_baskets_workspace_id", ["workspace_id"], False)],
    )
    _create(
        "basket_holdings",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("basket_id", sa.String(36), sa.ForeignKey("portfolio_baskets.id", ondelete="CASCADE"), nullable=False),
        sa.Column("symbol", sa.String(50), nullable=False),
        sa.Column("target_weight", sa.Float(), nullable=False),
        sa.Column("actual_shares", sa.Float(), nullable=False),
        sa.Column("avg_price", sa.Float(), nullable=False),
        indexes=[
            ("ix_basket_holdings_basket_id", ["basket_id"], False),
            ("ix_basket_holdings_symbol", ["symbol"], False),
        ],
    )
    _create(
        "risk_calibrations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("workspace_id", sa.String(36), sa.ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False),
        sa.Column("persona", sa.String(50), nullable=False),
        sa.Column("max_volatility", sa.Float(), nullable=False),
        sa.Column("max_drawdown_limit", sa.Float(), nullable=False),
        sa.Column("esg_preference", sa.Boolean(), nullable=False),
        indexes=[("ix_risk_calibrations_workspace_id", ["workspace_id"], False)],
    )
    _create(
        "paper_trade_orders",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("workspace_id", sa.String(36), sa.ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False),
        sa.Column("symbol", sa.String(50), nullable=False),
        sa.Column("order_type", sa.String(50), nullable=False),
        sa.Column("side", sa.String(20), nullable=False),
        sa.Column("shares", sa.Float(), nullable=False),
        sa.Column("executed_price", sa.Float(), nullable=False),
        sa.Column("status", sa.String(50), nullable=False),
        sa.Column("created_at", _tz_datetime(), nullable=True),
        indexes=[
            ("ix_paper_trade_orders_workspace_id", ["workspace_id"], False),
            ("ix_paper_trade_orders_symbol", ["symbol"], False),
        ],
    )
    _create(
        "portfolios",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("initial_capital", sa.Float()),
        sa.Column("cash", sa.Float()),
        sa.Column("invested_capital", sa.Float()),
        sa.Column("current_value", sa.Float()),
        sa.Column("total_pnl", sa.Float()),
        sa.Column("total_pnl_pct", sa.Float()),
        sa.Column("pnl_1d", sa.Float()),
        sa.Column("pnl_1d_pct", sa.Float()),
        sa.Column("initial_regime", sa.String(64)),
        sa.Column("current_regime", sa.String(64)),
        sa.Column("risk_persona", sa.String(32)),
        sa.Column("horizon", sa.String(16)),
        sa.Column("benchmark_nifty_return", sa.Float(), nullable=True),
        sa.Column("benchmark_fd_return", sa.Float(), nullable=True),
        sa.Column("alpha_vs_nifty", sa.Float(), nullable=True),
        sa.Column("alpha_vs_fd", sa.Float(), nullable=True),
        sa.Column("created_at", sa.String(32)),
        sa.Column("updated_at", sa.String(32)),
        sa.Column("as_of_date", sa.String(32)),
    )
    _create(
        "holdings",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("portfolio_id", sa.String(64), sa.ForeignKey("portfolios.id", ondelete="CASCADE")),
        sa.Column("symbol", sa.String(32), nullable=False),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("sector", sa.String(64)),
        sa.Column("shares", sa.Integer()),
        sa.Column("buy_price", sa.Float()),
        sa.Column("current_price", sa.Float()),
        sa.Column("prev_close_price", sa.Float(), nullable=True),
        sa.Column("invested_amount", sa.Float()),
        sa.Column("current_value", sa.Float()),
        sa.Column("unrealized_pnl", sa.Float()),
        sa.Column("unrealized_pnl_pct", sa.Float()),
        sa.Column("pnl_1d", sa.Float()),
        sa.Column("pnl_1d_pct", sa.Float()),
        sa.Column("weight", sa.Float()),
        sa.Column("updated_at", sa.String(32)),
        indexes=[("ix_holdings_portfolio_id", ["portfolio_id"], False)],
    )
    _create(
        "transactions",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("portfolio_id", sa.String(64), sa.ForeignKey("portfolios.id", ondelete="CASCADE")),
        sa.Column("symbol", sa.String(32), nullable=False),
        sa.Column("action", sa.String(16), nullable=False),
        sa.Column("shares", sa.Integer()),
        sa.Column("price", sa.Float()),
        sa.Column("amount", sa.Float()),
        sa.Column("fee", sa.Float()),
        sa.Column("timestamp", sa.String(32)),
        sa.Column("notes", sa.String(256), nullable=True),
        indexes=[("ix_transactions_portfolio_id", ["portfolio_id"], False)],
    )
    _create(
        "daily_snapshots",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("portfolio_id", sa.String(64), sa.ForeignKey("portfolios.id", ondelete="CASCADE")),
        sa.Column("date", sa.String(32), nullable=False),
        sa.Column("total_value", sa.Float()),
        sa.Column("invested_capital", sa.Float()),
        sa.Column("cash", sa.Float()),
        sa.Column("pnl_1d", sa.Float()),
        sa.Column("pnl_1d_pct", sa.Float()),
        sa.Column("total_pnl", sa.Float()),
        sa.Column("total_pnl_pct", sa.Float()),
        sa.Column("benchmark_nifty_price", sa.Float(), nullable=True),
        sa.Column("regime", sa.String(64), nullable=True),
        indexes=[
            ("ix_daily_snapshots_portfolio_id", ["portfolio_id"], False),
            ("ix_daily_snapshots_date", ["date"], False),
        ],
    )
    _create(
        "reviews",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("target_type", sa.String(32)),
        sa.Column("target_id", sa.String(64)),
        sa.Column("user_name", sa.String(128), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("review_text", sa.String(2048), nullable=False),
        sa.Column("claimed_return_pct", sa.Float(), nullable=True),
        sa.Column("claimed_duration", sa.String(64), nullable=True),
        sa.Column("actual_return_pct", sa.Float(), nullable=True),
        sa.Column("return_discrepancy_pct", sa.Float(), nullable=True),
        sa.Column("status", sa.String(32)),
        sa.Column("verification_badge", sa.String(256), nullable=True),
        sa.Column("rejection_reason", sa.String(512), nullable=True),
        sa.Column("created_at", sa.String(64), nullable=False),
        indexes=[
            ("ix_reviews_target_type", ["target_type"], False),
            ("ix_reviews_target_id", ["target_id"], False),
            ("ix_reviews_status", ["status"], False),
        ],
    )


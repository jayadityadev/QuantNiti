"""Alembic migrations: an empty database and a pre-migration database both reach head, and
existing rows survive. SQLite stands in for Neon; the migrations use portable DDL only."""

import pytest
from sqlalchemy import inspect, text

from app.db.migrate import upgrade_to_head
from app.db.session import create_db_engine

BASELINE_TABLES = {
    "users", "workspaces", "portfolio_baskets", "basket_holdings", "risk_calibrations",
    "paper_trade_orders", "portfolios", "holdings", "transactions", "daily_snapshots", "reviews",
}


@pytest.fixture
def engine(tmp_path):
    eng = create_db_engine(f"sqlite:///{tmp_path / 'm.db'}")
    yield eng
    eng.dispose()


def test_empty_database_upgrades_to_head(engine):
    upgrade_to_head(engine)
    tables = set(inspect(engine).get_table_names())
    assert BASELINE_TABLES <= tables
    assert "alembic_version" in tables


def test_head_matches_the_orm_models(engine):
    """Migrations and models describe the same tables and columns (no drift)."""
    from app.db.base import Base

    upgrade_to_head(engine)
    inspector = inspect(engine)
    for table in Base.metadata.sorted_tables:
        db_columns = {c["name"] for c in inspector.get_columns(table.name)}
        assert {c.name for c in table.columns} <= db_columns, table.name


def test_upgrade_is_repeatable(engine):
    upgrade_to_head(engine)
    upgrade_to_head(engine)
    with engine.connect() as conn:
        assert conn.execute(text("SELECT count(*) FROM alembic_version")).scalar() == 1


def _seed_pre_migration_rows(engine) -> None:
    """Rows as the application wrote them before Alembic existed."""
    with engine.begin() as conn:
        conn.execute(text(
            "INSERT INTO users (id, email, hashed_password, full_name, created_at, is_active) "
            "VALUES ('u-old', 'old@example.com', 'hash', 'Old User', '2026-01-01 00:00:00', 1)"))
        conn.execute(text(
            "INSERT INTO workspaces (id, user_id, name, created_at, is_default) "
            "VALUES ('w-old', 'u-old', 'Old Workspace', '2026-01-01 00:00:00', 1)"))
        conn.execute(text(
            "INSERT INTO portfolios (id, name, initial_capital, cash, current_value, risk_persona, horizon) "
            "VALUES ('p-old', 'Old Portfolio', 50000, 100, 50500, 'Balanced', '6M')"))
        conn.execute(text(
            "INSERT INTO holdings (portfolio_id, symbol, name, shares, buy_price) "
            "VALUES ('p-old', 'TCS', 'TCS Ltd', 3, 3500)"))
        conn.execute(text(
            "INSERT INTO reviews (id, target_type, target_id, user_name, rating, review_text, status, created_at) "
            "VALUES ('r-old', 'basket', 'balanced_6m', 'Someone', 4, 'ok', 'APPROVED', '2026-01-02')"))


def test_pre_migration_database_keeps_its_data(engine):
    # A database that create_all built: tables and rows exist, no alembic_version table.
    upgrade_to_head(engine, revision="0001")
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE alembic_version"))
    _seed_pre_migration_rows(engine)

    upgrade_to_head(engine)

    with engine.connect() as conn:
        assert conn.execute(text("SELECT email FROM users WHERE id='u-old'")).scalar() == "old@example.com"
        assert conn.execute(text("SELECT name FROM workspaces WHERE id='w-old'")).scalar() == "Old Workspace"
        assert conn.execute(text("SELECT name FROM portfolios WHERE id='p-old'")).scalar() == "Old Portfolio"
        assert conn.execute(text("SELECT shares FROM holdings WHERE portfolio_id='p-old'")).scalar() == 3
        assert conn.execute(text("SELECT user_name FROM reviews WHERE id='r-old'")).scalar() == "Someone"
        # 0002 added the persona column; the old user simply has none yet.
        assert conn.execute(text("SELECT risk_persona FROM users WHERE id='u-old'")).scalar() is None
        # 0003: old portfolios and reviews are kept, ownerless (so no user can reach them).
        assert conn.execute(text("SELECT owner_id FROM portfolios WHERE id='p-old'")).scalar() is None
        assert conn.execute(text("SELECT author_id FROM reviews WHERE id='r-old'")).scalar() is None
        # 0004: the drawdown column is NULL for old rows (read back as 0.0).
        assert conn.execute(text("SELECT max_drawdown_pct FROM portfolios WHERE id='p-old'")).scalar() is None
    assert {"alerts", "push_subscriptions", "refresh_tokens"} <= set(inspect(engine).get_table_names())


def test_database_missing_some_tables_gets_only_those(engine):
    # Auth tables exist (Neon before portfolios moved there); portfolio tables do not.
    upgrade_to_head(engine, revision="0001")
    with engine.begin() as conn:
        for table in ("daily_snapshots", "transactions", "holdings", "portfolios", "reviews"):
            conn.execute(text(f"DROP TABLE {table}"))
        conn.execute(text("DROP TABLE alembic_version"))
        conn.execute(text(
            "INSERT INTO users (id, email, hashed_password, is_active) VALUES ('u1', 'a@b.co', 'h', 1)"))

    upgrade_to_head(engine)

    assert BASELINE_TABLES <= set(inspect(engine).get_table_names())
    with engine.connect() as conn:
        assert conn.execute(text("SELECT count(*) FROM users")).scalar() == 1

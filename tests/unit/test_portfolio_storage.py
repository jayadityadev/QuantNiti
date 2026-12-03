"""Unit tests for SQLite Relational Multi-Portfolio Storage (Ticket #19)."""

import pytest
from sqlalchemy import inspect
from app.schemas.regime import MarketRegimeType
from app.schemas.basket import RiskPersona
from app.schemas.portfolio import BenchmarkComparisonLive, PortfolioHolding, PortfolioState
from app.data.storage import (
    PortfolioRepository,
)


OWNER = "user-a"
OTHER = "user-b"


@pytest.fixture
def repo(session_factory):
    """PortfolioRepository on a private migrated SQLite database."""
    return PortfolioRepository(session_factory)


@pytest.fixture
def sample_portfolio_state():
    """Create a sample PortfolioState for storage tests."""
    holdings = [
        PortfolioHolding(
            symbol="RELIANCE",
            name="Reliance Industries Ltd.",
            sector="Energy",
            shares=10,
            buy_price=2500.0,
            current_price=2600.0,
            prev_close_price=2550.0,
            invested_amount=25000.0,
            current_value=26000.0,
            unrealized_pnl=1000.0,
            unrealized_pnl_pct=4.0,
            pnl_1d=500.0,
            pnl_1d_pct=1.96,
            weight=0.52,
        ),
        PortfolioHolding(
            symbol="TCS",
            name="Tata Consultancy Services Ltd.",
            sector="Information Technology",
            shares=6,
            buy_price=3500.0,
            current_price=3600.0,
            prev_close_price=3580.0,
            invested_amount=21000.0,
            current_value=21600.0,
            unrealized_pnl=600.0,
            unrealized_pnl_pct=2.86,
            pnl_1d=120.0,
            pnl_1d_pct=0.56,
            weight=0.43,
        ),
    ]
    return PortfolioState(
        portfolio_id="port_test_001",
        name="Retirement SIP",
        initial_capital=50000.0,
        cash=2400.0,
        invested_capital=46000.0,
        current_value=50000.0,
        total_pnl=1600.0,
        total_pnl_pct=3.2,
        pnl_1d=620.0,
        pnl_1d_pct=1.25,
        holdings=holdings,
        benchmark_comparison=BenchmarkComparisonLive(
            portfolio_return_pct=3.2,
            nifty_return_pct=2.1,
            bank_fd_return_pct=0.58,
            alpha_vs_nifty=1.1,
            alpha_vs_fd=2.62,
        ),
        initial_regime=MarketRegimeType.LOW_VOLATILITY_BULL,
        current_regime=MarketRegimeType.LOW_VOLATILITY_BULL,
        risk_persona=RiskPersona.BALANCED,
        horizon="6M",
        created_at="2026-09-01",
        as_of_date="2026-09-03",
    )


def test_portfolio_schema_creation(repo):
    """Verify that portfolios, holdings, transactions, and daily_snapshots tables are created."""
    tables = inspect(repo.SessionLocal.kw["bind"]).get_table_names()
    assert "portfolios" in tables
    assert "holdings" in tables
    assert "transactions" in tables
    assert "daily_snapshots" in tables


def test_save_and_get_portfolio(repo, sample_portfolio_state):
    """Saving a portfolio persists portfolio record, holdings, transactions, and initial snapshot."""
    repo.save_portfolio(sample_portfolio_state, OWNER)

    fetched = repo.get_portfolio("port_test_001", OWNER)
    assert fetched is not None
    assert fetched.portfolio_id == "port_test_001"
    assert fetched.name == "Retirement SIP"
    assert fetched.initial_capital == 50000.0
    assert fetched.current_value == 50000.0
    assert fetched.pnl_1d == 620.0
    assert fetched.pnl_1d_pct == 1.25
    assert len(fetched.holdings) == 2

    # Check holding details
    rel = next(h for h in fetched.holdings if h.symbol == "RELIANCE")
    assert rel.shares == 10
    assert rel.pnl_1d == 500.0
    assert rel.prev_close_price == 2550.0

    # Verify transactions ledger recorded BUY actions
    txs = repo.get_transactions("port_test_001")
    assert len(txs) >= 2
    assert all(tx["action"] == "BUY" for tx in txs)

    # Verify daily snapshot was recorded
    snapshots = repo.get_daily_snapshots("port_test_001")
    assert len(snapshots) >= 1
    assert snapshots[0]["total_value"] == 50000.0


def test_list_portfolios(repo, sample_portfolio_state):
    """Listing portfolios returns all saved goal portfolios."""
    repo.save_portfolio(sample_portfolio_state, OWNER)

    # Save a second portfolio
    port2 = sample_portfolio_state.model_copy(
        update={"portfolio_id": "port_test_002", "name": "Emergency Buffer"}
    )
    repo.save_portfolio(port2, OWNER)

    all_ports = repo.list_portfolios(OWNER)
    assert len(all_ports) == 2
    names = [p.name for p in all_ports]
    assert "Retirement SIP" in names
    assert "Emergency Buffer" in names


def test_delete_portfolio_cascades(repo, sample_portfolio_state):
    """Deleting a portfolio removes portfolio record, holdings, transactions, and snapshots."""
    repo.save_portfolio(sample_portfolio_state, OWNER)
    assert repo.get_portfolio("port_test_001", OWNER) is not None

    deleted = repo.delete_portfolio("port_test_001", OWNER)
    assert deleted is True
    assert repo.get_portfolio("port_test_001", OWNER) is None
    assert len(repo.get_transactions("port_test_001")) == 0
    assert len(repo.get_daily_snapshots("port_test_001")) == 0


def test_another_users_portfolio_is_invisible_and_untouchable(repo, sample_portfolio_state):
    repo.save_portfolio(sample_portfolio_state, OWNER)

    assert repo.get_portfolio("port_test_001", OTHER) is None
    assert repo.list_portfolios(OTHER) == []
    assert repo.delete_portfolio("port_test_001", OTHER) is False
    with pytest.raises(ValueError):
        repo.save_portfolio(sample_portfolio_state, OTHER)

    # The owner's portfolio is unchanged by all of that.
    assert repo.get_portfolio("port_test_001", OWNER) is not None
    assert len(repo.list_portfolios(OWNER)) == 1


def test_max_drawdown_is_persisted_and_read_back(repo, sample_portfolio_state):
    repo.save_portfolio(sample_portfolio_state.model_copy(update={"max_drawdown_pct": -0.15}), OWNER)
    assert repo.get_portfolio("port_test_001", OWNER).max_drawdown_pct == -0.15
    assert repo.list_portfolios(OWNER)[0].max_drawdown_pct == -0.15


def test_max_drawdown_follows_the_daily_value_history(repo, sample_portfolio_state):
    """A portfolio that fell from its peak stores that fall, so a drawdown alert can fire from storage."""
    from app.ml.alerts.evaluator import evaluate_drawdown_breach

    for day, value in [("2026-09-01", 100000.0), ("2026-09-02", 110000.0), ("2026-09-03", 88000.0), ("2026-09-04", 95000.0)]:
        repo.save_portfolio(
            sample_portfolio_state.model_copy(update={"as_of_date": day, "current_value": value}), OWNER
        )

    stored = repo.get_portfolio("port_test_001", OWNER)
    assert stored.max_drawdown_pct == pytest.approx(88000.0 / 110000.0 - 1.0)  # -20%, from the 110k peak
    alert = evaluate_drawdown_breach(stored)  # Balanced persona: 12% limit
    assert alert is not None and alert.metric_value == pytest.approx(0.2)


def test_max_drawdown_of_a_rising_portfolio_is_zero(repo, sample_portfolio_state):
    for day, value in [("2026-09-01", 100.0), ("2026-09-02", 101.0)]:
        repo.save_portfolio(sample_portfolio_state.model_copy(update={"as_of_date": day, "current_value": value}), OWNER)
    assert repo.get_portfolio("port_test_001", OWNER).max_drawdown_pct == 0.0


def test_a_same_day_recovery_does_not_erase_a_recorded_drawdown(repo, sample_portfolio_state):
    """The day's snapshot is overwritten on every save, so the stored worst fall must be kept."""
    for day, value in [("2026-09-01", 100000.0), ("2026-09-02", 80000.0), ("2026-09-02", 100000.0)]:
        repo.save_portfolio(sample_portfolio_state.model_copy(update={"as_of_date": day, "current_value": value}), OWNER)
    assert repo.get_portfolio("port_test_001", OWNER).max_drawdown_pct == pytest.approx(-0.2)


def test_a_refreshed_portfolio_returns_and_keeps_its_stored_drawdown(session_factory):
    """GET /portfolios/{id} refreshes prices; the result must carry the persisted drawdown, not 0."""
    from sqlalchemy import update

    from app.data.provider import MockDataProvider
    from app.data.service import MarketDataService
    from app.db.models import PortfolioRecord
    from app.ml.simulation.service import PortfolioService
    from app.schemas.portfolio import CreatePortfolioRequest

    service = PortfolioService(
        market_service=MarketDataService(provider=MockDataProvider()), repository=PortfolioRepository(session_factory)
    )
    pid = service.create_portfolio(CreatePortfolioRequest(name="G", capital=50000.0), OWNER).portfolio_id
    with session_factory() as session:
        session.execute(update(PortfolioRecord).where(PortfolioRecord.id == pid).values(max_drawdown_pct=-0.3))
        session.commit()

    assert service.get_portfolio(pid, OWNER).max_drawdown_pct == pytest.approx(-0.3)
    assert service.list_portfolios(OWNER)[0].max_drawdown_pct == pytest.approx(-0.3)

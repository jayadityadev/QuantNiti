"""Integration tests for PortfolioService (Virtual Paper Portfolio Simulator)."""

import pytest

from app.schemas.basket import RiskPersona
from app.schemas.portfolio import (
    BrokerOrderSheet,
    CreatePortfolioRequest,
    PortfolioState,
    RebalanceAlert,
)
from app.data.service import MarketDataService
from app.ml.forecasting.service import ExploreService
from app.ml.portfolio.service import GrowService
from app.ml.regime.service import RegimeService
from app.data.storage import PortfolioRepository
from app.ml.simulation.service import PortfolioService

OWNER = "user-a"


@pytest.fixture
def portfolio_service(session_factory):
    """Create PortfolioService with all domain dependencies."""
    market_svc = MarketDataService()
    regime_svc = RegimeService(market_service=market_svc)
    explore_svc = ExploreService(market_service=market_svc, regime_service=regime_svc)
    grow_svc = GrowService(
        market_service=market_svc,
        regime_service=regime_svc,
        explore_service=explore_svc,
    )
    return PortfolioService(
        market_service=market_svc,
        regime_service=regime_svc,
        grow_service=grow_svc,
        repository=PortfolioRepository(session_factory),
    )


def test_create_and_get_portfolio(portfolio_service: PortfolioService):
    """Creating a portfolio automatically generates basket allocations and persists state."""
    req = CreatePortfolioRequest(
        name="Test Portfolio Alpha",
        capital=50000.0,
        horizon="6M",
        risk_persona=RiskPersona.BALANCED,
    )

    portfolio = portfolio_service.create_portfolio(req, OWNER)
    assert isinstance(portfolio, PortfolioState)
    assert portfolio.initial_capital == 50000.0
    assert len(portfolio.holdings) >= 4

    # Retrieve portfolio
    fetched = portfolio_service.get_portfolio(portfolio.portfolio_id, OWNER)
    assert fetched.portfolio_id == portfolio.portfolio_id
    assert fetched.current_value > 0
    assert fetched.benchmark_comparison is not None


def test_rebalance_diff_and_apply(portfolio_service: PortfolioService):
    """Evaluate rebalance alert and apply rebalance."""
    req = CreatePortfolioRequest(
        name="Dynamic Portfolio",
        capital=75000.0,
        horizon="6M",
        risk_persona=RiskPersona.BALANCED,
    )
    portfolio = portfolio_service.create_portfolio(req, OWNER)

    # Get rebalance diff
    diff_alert = portfolio_service.get_rebalance_diff(portfolio.portfolio_id, OWNER)
    assert isinstance(diff_alert, RebalanceAlert)
    assert diff_alert.portfolio_id == portfolio.portfolio_id

    # Apply rebalance
    updated = portfolio_service.apply_rebalance(portfolio.portfolio_id, OWNER)
    assert updated.portfolio_id == portfolio.portfolio_id
    assert len(updated.holdings) >= 4


def test_get_order_sheet(portfolio_service: PortfolioService):
    """Export 1-click broker order sheet for Zerodha and Groww."""
    req = CreatePortfolioRequest(
        name="Order Sheet Test",
        capital=60000.0,
        horizon="3M",
        risk_persona=RiskPersona.CONSERVATIVE,
    )
    portfolio = portfolio_service.create_portfolio(req, OWNER)

    sheet = portfolio_service.get_order_sheet(portfolio.portfolio_id, OWNER)
    assert isinstance(sheet, BrokerOrderSheet)
    assert sheet.total_orders > 0
    assert "Zerodha" in sheet.zerodha_csv_text or "Instrument" in sheet.zerodha_csv_text
    assert "Groww" in sheet.groww_clipboard_text or "QuantNiti" in sheet.groww_clipboard_text


def test_get_nonexistent_portfolio_raises_error(portfolio_service: PortfolioService):
    """Nonexistent portfolio ID raises KeyError / ValueError."""
    with pytest.raises(KeyError):
        portfolio_service.get_portfolio("nonexistent_id_999", OWNER)


def test_delete_during_refresh_does_not_resurrect_portfolio(tmp_path, session_factory):
    """GET refresh and DELETE run in the threadpool; a delete issued while a refresh is
    fetching quotes must not be undone by the refresh's save (save is an upsert)."""
    import threading

    from app.data.cache import ParquetMarketCache
    from app.data.provider import MockDataProvider
    from app.data.storage import PortfolioRepository

    market_svc = MarketDataService(provider=MockDataProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "c"))
    service = PortfolioService(
        market_service=market_svc,
        repository=PortfolioRepository(session_factory),
    )
    portfolio = service.create_portfolio(
        CreatePortfolioRequest(name="Race", capital=50000.0, horizon="6M", risk_persona=RiskPersona.BALANCED), OWNER
    )
    pid = portfolio.portfolio_id

    real_quote = market_svc.get_latest_quote
    deleter = threading.Thread(target=service.delete_portfolio, args=(pid, OWNER))

    def quote_while_deleting(symbol, *args, **kwargs):
        if not deleter.is_alive() and deleter.ident is None:
            deleter.start()
            deleter.join(timeout=0.5)  # without serialisation the delete completes here
        return real_quote(symbol, *args, **kwargs)

    market_svc.get_latest_quote = quote_while_deleting
    service.get_portfolio(pid, OWNER)
    deleter.join(timeout=5)

    assert not deleter.is_alive()
    assert service.repository.get_portfolio(pid, OWNER) is None
    assert pid not in [p.portfolio_id for p in service.list_portfolios(OWNER)]


def test_other_users_cannot_read_or_remove_a_portfolio(portfolio_service: PortfolioService):
    portfolio = portfolio_service.create_portfolio(
        CreatePortfolioRequest(name="Mine", capital=50000.0, horizon="6M", risk_persona=RiskPersona.BALANCED),
        OWNER,
    )
    pid = portfolio.portfolio_id

    with pytest.raises(KeyError):
        portfolio_service.get_portfolio(pid, "user-b")
    assert portfolio_service.delete_portfolio(pid, "user-b") is False
    assert portfolio_service.list_portfolios("user-b") == []
    assert portfolio_service.get_portfolio(pid, OWNER).portfolio_id == pid

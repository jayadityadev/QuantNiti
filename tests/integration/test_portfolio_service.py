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


class _FixedMarket:
    """Quotes and a NIFTY history the test controls."""

    def __init__(self, nifty_closes, nifty_now, prices):
        import pandas as pd

        self._hist = pd.DataFrame(
            {"close": list(nifty_closes.values())}, index=pd.DatetimeIndex(list(nifty_closes.keys()), name="date")
        )
        self._nifty_now = nifty_now
        self._prices = prices

    def get_latest_quote(self, symbol):
        from types import SimpleNamespace

        price = self._nifty_now if symbol == "^NSEI" else self._prices[symbol]
        return SimpleNamespace(current_price=price, previous_close=price, day_change=0.0)

    def get_history(self, symbol):
        assert symbol == "^NSEI"
        return self._hist


class _FixedRegime:
    def get_current_regime(self):
        from types import SimpleNamespace
        from app.schemas.regime import MarketRegimeType

        return SimpleNamespace(regime=MarketRegimeType.LOW_VOLATILITY_BULL)


def _stored_portfolio(session_factory, market, created):
    from app.ml.simulation.portfolio import create_portfolio_from_allocations
    from app.schemas.regime import MarketRegimeType

    service = PortfolioService(
        market_service=market,
        regime_service=_FixedRegime(),
        grow_service=object(),
        repository=PortfolioRepository(session_factory),
    )
    portfolio = create_portfolio_from_allocations(
        name="Benchmark window",
        capital=50000.0,
        allocations=[{"symbol": "ABC", "name": "ABC Ltd", "sector": "IT", "weight": 1.0, "price": 100.0}],
        risk_persona=RiskPersona.BALANCED,
        horizon="6M",
        active_regime=MarketRegimeType.LOW_VOLATILITY_BULL,
        as_of_date=created.isoformat(),
    )
    service.repository.save_portfolio(portfolio, OWNER)
    return service, portfolio.portfolio_id


def _nifty_series(end, days, start_level=20000.0, step=-50.0):
    """Daily closes over `days` days ending at `end`, falling by `step` a day."""
    from datetime import timedelta

    return {end - timedelta(days=days - 1 - k): start_level + step * k for k in range(days)}


def test_brand_new_portfolio_has_no_nifty_figure_from_another_window(session_factory):
    """A portfolio created today has no NIFTY close to measure from: no NIFTY return and no alpha,
    not the 30-day NIFTY move (which read as about -12% alpha on a portfolio a few minutes old)."""
    from datetime import datetime, timezone

    today = datetime.now(timezone.utc).date()
    closes = _nifty_series(today, 60)
    market = _FixedMarket(closes, nifty_now=list(closes.values())[-1], prices={"ABC": 100.0})
    service, pid = _stored_portfolio(session_factory, market, created=today)

    bench = service.get_portfolio(pid, OWNER).benchmark_comparison
    assert bench.portfolio_return_pct == 0.0
    assert bench.nifty_return_pct is None
    assert bench.alpha_vs_nifty is None
    assert bench.bank_fd_return_pct == 0.0


def test_benchmark_is_measured_from_the_portfolio_creation_date(session_factory):
    """A portfolio 45 days old is compared with NIFTY from its creation-date close, not the close 30 rows back."""
    from datetime import datetime, timedelta, timezone

    today = datetime.now(timezone.utc).date()
    created = today - timedelta(days=45)
    closes = _nifty_series(today, 90)  # falls 50 a day
    base = closes[created]
    market = _FixedMarket(closes, nifty_now=base * 1.10, prices={"ABC": 105.0})
    service, pid = _stored_portfolio(session_factory, market, created=created)

    bench = service.get_portfolio(pid, OWNER).benchmark_comparison
    assert bench.nifty_return_pct == pytest.approx(10.0, abs=0.01)
    assert bench.alpha_vs_nifty == pytest.approx(bench.portfolio_return_pct - 10.0, abs=0.02)
    assert bench.bank_fd_return_pct == pytest.approx(7.0 * 45 / 365.0, abs=0.01)

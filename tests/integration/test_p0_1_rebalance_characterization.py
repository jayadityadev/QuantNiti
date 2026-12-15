"""P0-1 Characterization Tests: Regime-Shift Rebalance Detection, Empty-Target Liquidation,
Accounting Invariants, Out-of-Range Guardrails, and Concurrency/Resurrection."""

from types import SimpleNamespace
import pytest
from httpx import ASGITransport, AsyncClient

from app.api.app import create_app
from app.core.config import settings
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService
from app.data.storage import PortfolioRepository
from app.ml.forecasting.service import ExploreService
from app.ml.portfolio.service import GrowService
from app.ml.regime.service import RegimeService
from app.ml.simulation.portfolio import create_portfolio_from_allocations
from app.ml.simulation.rebalance import compute_rebalance_diff, execute_rebalance
from app.ml.simulation.service import PortfolioService
from app.schemas.basket import BasketRecommendationResponse, RiskPersona
from app.schemas.regime import MarketRegimeType


def _build_test_app(session_factory, bind_db, *, regime_svc=None, grow_svc=None):
    market_svc = MarketDataService(provider=MockDataProvider())
    r_svc = regime_svc or RegimeService(market_service=market_svc)
    e_svc = ExploreService(market_service=market_svc, regime_service=r_svc)
    g_svc = grow_svc or GrowService(
        market_service=market_svc,
        regime_service=r_svc,
        explore_service=e_svc,
    )
    repo = PortfolioRepository(session_factory)
    p_svc = PortfolioService(
        market_service=market_svc,
        regime_service=r_svc,
        grow_service=g_svc,
        repository=repo,
    )
    app = create_app(
        service=market_svc,
        regime_service=r_svc,
        explore_service=e_svc,
        grow_service=g_svc,
        portfolio_service=p_svc,
    )
    return bind_db(app), p_svc, repo


def test_empty_target_diff_does_not_recommend_sell_all():
    """P0-1.1 (unit): Empty target allocations must never recommend selling all holdings."""
    portfolio = create_portfolio_from_allocations(
        name="Holdings Guard",
        capital=50000.0,
        allocations=[
            {"symbol": "RELIANCE", "name": "Reliance", "sector": "Energy", "weight": 0.5, "price": 2500.0},
            {"symbol": "INFY", "name": "Infosys", "sector": "IT", "weight": 0.5, "price": 1500.0},
        ],
        risk_persona=RiskPersona.BALANCED,
        horizon="6M",
        active_regime=MarketRegimeType.LOW_VOLATILITY_BULL,
    )
    alert = compute_rebalance_diff(
        portfolio=portfolio,
        target_allocations=[],
        current_regime=MarketRegimeType.LOW_VOLATILITY_BULL,
    )
    assert alert.is_rebalance_recommended is False
    assert alert.estimated_friction_inr == 0.0
    assert all(item.action == "HOLD" and item.target_shares == item.current_shares for item in alert.items)


@pytest.mark.asyncio
async def test_empty_target_recommendation_does_not_liquidate_portfolio(session_factory, bind_db, make_user):
    """P0-1.1 (API): When GrowService returns empty allocations, rebalance must not liquidate holdings."""
    class EmptyGrowService:
        def recommend_basket(self, capital=50000.0, horizon="6M", risk_persona=RiskPersona.BALANCED):
            return BasketRecommendationResponse.model_construct(
                basket_id="empty",
                active_regime=MarketRegimeType.LOW_VOLATILITY_BULL,
                allocations=[],
            )

    owner_id, headers = make_user("p01_empty@example.com")
    app, p_svc, repo = _build_test_app(session_factory, bind_db)
    # Seed portfolio with real GrowService first
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=headers) as client:
        res_create = await client.post(
            f"{settings.api_prefix}/portfolios/activate",
            json={"name": "Outage Test", "capital": 50000.0, "horizon": "6M", "risk_persona": "Balanced"},
        )
        assert res_create.status_code == 200
        pid = res_create.json()["portfolio_id"]
        initial_holdings_count = len(res_create.json()["holdings"])
        assert initial_holdings_count >= 4

    # Swap grow_service to return empty allocations (simulating stock-history outage)
    p_svc.grow_service = EmptyGrowService()
    app.state.grow_service = p_svc.grow_service

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=headers) as client:
        res_diff = await client.get(f"{settings.api_prefix}/portfolio/{pid}/rebalance")
        res_apply = await client.post(f"{settings.api_prefix}/portfolio/{pid}/rebalance/apply")

    stored = repo.get_portfolio(pid, owner_id)
    assert stored is not None
    assert len(stored.holdings) == initial_holdings_count
    assert res_diff.status_code >= 400
    assert res_apply.status_code >= 400


@pytest.mark.asyncio
async def test_regime_shift_detected_when_portfolio_regime_differs_from_live_regime(session_factory, bind_db, auth_headers):
    """P0-1.2: Regime shift between stored portfolio.current_regime and live regime must be detected."""
    class MutableRegimeService:
        def __init__(self, initial: MarketRegimeType):
            self.regime = initial

        def get_current_regime(self):
            return SimpleNamespace(regime=self.regime, confidence=0.85)

    regime_svc = MutableRegimeService(MarketRegimeType.LOW_VOLATILITY_BULL)
    app, _, _ = _build_test_app(session_factory, bind_db, regime_svc=regime_svc)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=auth_headers) as client:
        res_create = await client.post(
            f"{settings.api_prefix}/portfolios/activate",
            json={"name": "Regime Shift Port", "capital": 50000.0, "horizon": "6M", "risk_persona": "Balanced"},
        )
        assert res_create.status_code == 200
        pid = res_create.json()["portfolio_id"]
        assert res_create.json()["current_regime"] == MarketRegimeType.LOW_VOLATILITY_BULL.value

        # Now market shifts to High-Volatility Bear
        regime_svc.regime = MarketRegimeType.HIGH_VOLATILITY_BEAR
        res_diff = await client.get(f"{settings.api_prefix}/portfolio/{pid}/rebalance")
        assert res_diff.status_code == 200
        diff = res_diff.json()

        assert diff["previous_regime"] == MarketRegimeType.LOW_VOLATILITY_BULL.value
        assert diff["new_regime"] == MarketRegimeType.HIGH_VOLATILITY_BEAR.value
        assert diff["is_rebalance_recommended"] is True
        assert "shifted" in diff["trigger_reason"].lower()


def test_apply_rebalance_accounting_cost_basis_pnl_friction_and_transactions(session_factory, make_user):
    """P0-1.3: Rebalance execution must preserve cost basis, reflect friction in total_pnl, and log transactions."""
    owner_id, _ = make_user("p01_acct@example.com")
    repo = PortfolioRepository(session_factory)

    # Create portfolio at lower prices, then appreciate prices before rebalance
    portfolio = create_portfolio_from_allocations(
        name="Accounting Port",
        capital=100000.0,
        allocations=[
            {"symbol": "RELIANCE", "name": "Reliance", "sector": "Energy", "weight": 0.50, "price": 2000.0, "shares": 25},
            {"symbol": "INFY", "name": "Infosys", "sector": "IT", "weight": 0.50, "price": 1000.0, "shares": 50},
        ],
        risk_persona=RiskPersona.BALANCED,
        horizon="6M",
        active_regime=MarketRegimeType.LOW_VOLATILITY_BULL,
    )
    # Simulate price appreciation: RELIANCE 2000 -> 2400 (+20%), INFY 1000 -> 1200 (+20%)
    for h in portfolio.holdings:
        if h.symbol == "RELIANCE":
            h.current_price = 2400.0
            h.current_value = 25 * 2400.0
            h.unrealized_pnl = h.current_value - h.invested_amount
            h.unrealized_pnl_pct = 20.0
        elif h.symbol == "INFY":
            h.current_price = 1200.0
            h.current_value = 50 * 1200.0
            h.unrealized_pnl = h.current_value - h.invested_amount
            h.unrealized_pnl_pct = 20.0
    portfolio.current_value = 120000.0
    portfolio.total_pnl = 20000.0
    portfolio.total_pnl_pct = 20.0

    repo.save_portfolio(portfolio, owner_id)

    # Trim INFY from 50 -> 25 shares, keep RELIANCE at 25 shares, buy ITC
    target_allocations = [
        {"symbol": "RELIANCE", "name": "Reliance", "sector": "Energy", "weight": 0.50, "price": 2400.0, "shares": 25},
        {"symbol": "INFY", "name": "Infosys", "sector": "IT", "weight": 0.25, "price": 1200.0, "shares": 25},
        {"symbol": "ITC", "name": "ITC Ltd", "sector": "FMCG", "weight": 0.25, "price": 500.0, "shares": 50},
    ]
    alert = compute_rebalance_diff(
        portfolio=portfolio,
        target_allocations=target_allocations,
        current_regime=MarketRegimeType.HIGH_VOLATILITY_BEAR,
        latest_prices={"RELIANCE": 2400.0, "INFY": 1200.0, "ITC": 500.0},
    )
    assert alert.estimated_friction_inr > 0.0

    rebalanced = execute_rebalance(portfolio, alert)

    # 1. total_pnl reflects friction deduction (equals current_value - initial_capital)
    assert rebalanced.total_pnl == round(rebalanced.current_value - rebalanced.initial_capital, 2)
    assert rebalanced.total_pnl < 20000.0
    assert rebalanced.total_pnl_pct == round((rebalanced.current_value / rebalanced.initial_capital - 1.0) * 100.0, 2)

    # 2. Retained/trimmed holdings preserve original buy_price and non-zero unrealized_pnl
    h_map = {h.symbol: h for h in rebalanced.holdings}
    assert h_map["RELIANCE"].buy_price == 2000.0
    assert h_map["RELIANCE"].unrealized_pnl == round(25 * (2400.0 - 2000.0), 2)
    assert h_map["INFY"].buy_price == 1000.0
    assert h_map["INFY"].unrealized_pnl == round(25 * (1200.0 - 1000.0), 2)

    # 3. Rebalance transactions recorded via PortfolioService.apply_rebalance
    market_svc = MarketDataService(provider=MockDataProvider())
    class FixedGrow:
        def recommend_basket(self, capital=50000.0, horizon="6M", risk_persona=RiskPersona.BALANCED):
            return BasketRecommendationResponse.model_construct(
                basket_id="fixed",
                active_regime=MarketRegimeType.HIGH_VOLATILITY_BEAR,
                allocations=[
                    SimpleNamespace(symbol="RELIANCE", name="Reliance", sector="Energy", weight=0.50, current_price=2400.0, shares=25, shares_approx=25),
                    SimpleNamespace(symbol="INFY", name="Infosys", sector="IT", weight=0.25, current_price=1200.0, shares=25, shares_approx=25),
                    SimpleNamespace(symbol="ITC", name="ITC Ltd", sector="FMCG", weight=0.25, current_price=500.0, shares=50, shares_approx=50),
                ],
            )
    p_svc = PortfolioService(market_service=market_svc, grow_service=FixedGrow(), repository=repo)
    p_svc.apply_rebalance(portfolio.portfolio_id, owner_id)
    txs = repo.get_transactions(portfolio.portfolio_id)
    rebalance_txs = [t for t in txs if "rebalance" in (t.get("notes") or "").lower()]
    assert len(rebalance_txs) >= 2


@pytest.mark.asyncio
async def test_rebalance_does_not_500_on_out_of_range_capital_or_horizon(session_factory, bind_db, auth_headers):
    """P0-1.5: Out-of-range capital (>1 Cr) or non-preset horizon must not return HTTP 500 on rebalance routes."""
    app, _, _ = _build_test_app(session_factory, bind_db)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=auth_headers) as client:
        res_create = await client.post(
            f"{settings.api_prefix}/portfolios/activate",
            json={
                "name": "HNI Custom Port",
                "capital": 20000000.0,
                "horizon": "6M",
                "risk_persona": "Balanced",
                "custom_allocations": [
                    {"symbol": "RELIANCE", "name": "Reliance", "sector": "Energy", "weight": 0.5, "price": 2500.0, "shares": 4000},
                    {"symbol": "TCS", "name": "TCS", "sector": "IT", "weight": 0.5, "price": 4000.0, "shares": 2500},
                ],
            },
        )
        assert res_create.status_code == 200
        pid = res_create.json()["portfolio_id"]

        res_diff = await client.get(f"{settings.api_prefix}/portfolio/{pid}/rebalance")
        assert res_diff.status_code in (200, 400)

        res_apply = await client.post(f"{settings.api_prefix}/portfolio/{pid}/rebalance/apply")
        assert res_apply.status_code in (200, 400)


def test_mtm_refresh_does_not_resurrect_deleted_portfolio(session_factory, make_user):
    """P0-1.4: Concurrent delete during MTM refresh must not resurrect the deleted portfolio."""
    owner_id, _ = make_user("p01_del@example.com")
    repo = PortfolioRepository(session_factory)

    portfolio = create_portfolio_from_allocations(
        name="Ephemeral Port",
        capital=50000.0,
        allocations=[
            {"symbol": "RELIANCE", "name": "Reliance", "sector": "Energy", "weight": 1.0, "price": 2500.0, "shares": 20},
        ],
    )
    repo.save_portfolio(portfolio, owner_id)

    # Simulate another worker deleting the portfolio while get_portfolio() is fetching quotes
    base_market = MarketDataService(provider=MockDataProvider())
    class ConcurrentDeleteMarket:
        def get_latest_quote(self, symbol: str):
            repo.delete_portfolio(portfolio.portfolio_id, owner_id)
            return base_market.get_latest_quote(symbol)
        def get_history(self, symbol: str, *args, **kwargs):
            return base_market.get_history(symbol, *args, **kwargs)

    p_svc = PortfolioService(market_service=ConcurrentDeleteMarket(), repository=repo)
    try:
        p_svc.get_portfolio(portfolio.portfolio_id, owner_id)
    except KeyError:
        pass

    assert repo.get_portfolio(portfolio.portfolio_id, owner_id) is None

"""Characterization tests for P0-3: Grow Wizard Custom Horizon, ESG Selection, Outage 503 & Trust Card Honesty."""

import pandas as pd
import pytest
from httpx import ASGITransport, AsyncClient

from app.api.app import create_app
from app.core.config import settings
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService
from app.ml.forecasting.service import ExploreService
from app.ml.portfolio.growth_calculator import build_trust_card_pillars
from app.ml.portfolio.service import GrowService
from app.ml.regime.service import RegimeService
from app.schemas.basket import RiskPersona
from app.schemas.regime import MarketRegimeType
from app.universe import get_esg_score_for_symbol, get_universe_metadata


def _build_app(tmp_path, provider=None):
    cache = ParquetMarketCache(cache_dir=tmp_path / "cache")
    prov = provider or MockDataProvider()
    market_svc = MarketDataService(provider=prov, cache=cache)
    regime_svc = RegimeService(market_service=market_svc)
    explore_svc = ExploreService(market_service=market_svc, regime_service=regime_svc)
    grow_svc = GrowService(
        market_service=market_svc,
        regime_service=regime_svc,
        explore_service=explore_svc,
    )
    app = create_app(
        service=market_svc,
        regime_service=regime_svc,
        explore_service=explore_svc,
        grow_service=grow_svc,
    )
    return app, grow_svc


@pytest.mark.asyncio
async def test_grow_recommend_accepts_custom_horizons_1m_to_36m(tmp_path):
    """POST /api/grow/recommend accepts custom horizons 1M-36M and scales projections/benchmarks/savings."""
    app, _ = _build_app(tmp_path)
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        responses = {}
        for horizon in ("2M", "9M", "12M", "18M", "24M", "36M"):
            resp = await client.post(
                f"{settings.api_prefix}/grow/recommend",
                json={"capital": 50000.0, "horizon": horizon, "risk_persona": "Balanced"},
            )
            assert resp.status_code == 200, f"Expected 200 for horizon={horizon}, got {resp.status_code}: {resp.text}"
            data = resp.json()
            assert data["horizon"] == horizon
            assert len(data["allocations"]) >= 4

            gp = data["growth_projections"]
            assert gp["pessimistic"]["expected_return_pct"] <= gp["base"]["expected_return_pct"]
            assert gp["base"]["expected_return_pct"] <= gp["optimistic"]["expected_return_pct"]
            responses[horizon] = data

        # Verify multi-year scaling beyond 12M (FD benchmark and fee savings)
        fd_12m = next(c for c in responses["12M"]["benchmark_comparisons"] if "Fixed Deposit" in c["name"])
        fd_24m = next(c for c in responses["24M"]["benchmark_comparisons"] if "Fixed Deposit" in c["name"])
        fd_36m = next(c for c in responses["36M"]["benchmark_comparisons"] if "Fixed Deposit" in c["name"])
        assert fd_24m["projected_return_pct"] > fd_12m["projected_return_pct"]
        assert fd_36m["projected_return_pct"] > fd_24m["projected_return_pct"]

        sav_12m = responses["12M"]["trust_card"]["disintermediation_savings"]["estimated_annual_savings_rupees"]
        sav_24m = responses["24M"]["trust_card"]["disintermediation_savings"]["estimated_annual_savings_rupees"]
        assert sav_24m == pytest.approx(sav_12m * 2.0, rel=1e-2)


@pytest.mark.asyncio
async def test_grow_recommend_rejects_out_of_range_and_malformed_horizons(tmp_path):
    """POST /api/grow/recommend rejects out-of-range (<1M, >36M) and malformed horizons with HTTP 422."""
    app, _ = _build_app(tmp_path)
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        for bad_horizon in ("0M", "37M", "abc", "-6M", "5Y"):
            resp = await client.post(
                f"{settings.api_prefix}/grow/recommend",
                json={"capital": 50000.0, "horizon": bad_horizon, "risk_persona": "Balanced"},
            )
            assert resp.status_code == 422, f"Expected 422 for {bad_horizon}, got {resp.status_code}"


def test_esg_conscious_actively_incorporates_esg_in_candidate_selection(tmp_path, monkeypatch):
    """ESG_CONSCIOUS must score ESG during candidate selection rather than using the generic BALANCED pool."""
    _, grow_svc = _build_app(tmp_path)

    # First see which symbols BALANCED picks on the exact same MockDataProvider data
    balanced_resp = grow_svc.recommend_basket(
        capital=50000.0,
        horizon="6M",
        risk_persona=RiskPersona.BALANCED,
    )
    balanced_symbols = {a.symbol for a in balanced_resp.allocations if a.symbol != "LIQUIDBEES"}

    # Assign low ESG (25.0) to BALANCED's selected symbols and high ESG (92.0) to other universe symbols
    all_symbols = {m["symbol"] for m in get_universe_metadata(include_benchmarks=False)}
    other_symbols = all_symbols - balanced_symbols

    def fake_esg(sym: str):
        if sym in balanced_symbols:
            score = 25.0
        elif sym in other_symbols:
            score = 92.0
        else:
            score = 50.0
        return {
            "esg_composite": score,
            "esg_environment": score,
            "esg_social": score,
            "esg_governance": score,
        }

    monkeypatch.setattr("app.ml.portfolio.service.get_esg_score_for_symbol", fake_esg)
    monkeypatch.setattr("app.ml.portfolio.hrp.get_esg_score_for_symbol", fake_esg)

    bal_patched = grow_svc.recommend_basket(
        capital=50000.0,
        horizon="6M",
        risk_persona=RiskPersona.BALANCED,
    )
    esg_patched = grow_svc.recommend_basket(
        capital=50000.0,
        horizon="6M",
        risk_persona=RiskPersona.ESG_CONSCIOUS,
    )

    bal_syms = {a.symbol for a in bal_patched.allocations if a.symbol != "LIQUIDBEES"}
    esg_syms = {a.symbol for a in esg_patched.allocations if a.symbol != "LIQUIDBEES"}

    assert esg_syms != bal_syms, "ESG_CONSCIOUS selected the exact same candidate pool as BALANCED"

    mean_esg_bal = sum(fake_esg(s)["esg_composite"] for s in bal_syms) / len(bal_syms)
    mean_esg_esg = sum(fake_esg(s)["esg_composite"] for s in esg_syms) / len(esg_syms)
    assert mean_esg_esg > mean_esg_bal
    assert esg_patched.portfolio_esg_score > bal_patched.portfolio_esg_score


class _StockOutageProvider(MockDataProvider):
    """Returns benchmark index history (^NSEI, ^INDIAVIX) while all equity histories are empty."""

    def fetch_history(self, symbol: str, start_date=None, end_date=None, period=None) -> pd.DataFrame:
        if symbol in ("^NSEI", "^INDIAVIX"):
            return super().fetch_history(symbol, start_date=start_date, end_date=end_date, period=period)
        return pd.DataFrame()


@pytest.mark.asyncio
async def test_grow_recommend_returns_503_on_stock_history_outage(tmp_path):
    """When equity histories are unavailable while ^NSEI is cached, /api/grow/recommend returns 503."""
    app, _ = _build_app(tmp_path, provider=_StockOutageProvider())
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        resp = await client.post(
            f"{settings.api_prefix}/grow/recommend",
            json={"capital": 50000.0, "horizon": "6M", "risk_persona": "Balanced"},
        )
        assert resp.status_code == 503, f"Expected 503 on stock outage, got {resp.status_code}: {resp.text}"


@pytest.mark.asyncio
async def test_trust_card_savings_proportional_no_500_floor_and_honest_reliability(tmp_path):
    """Trust Card savings has no ₹500 floor and scales with capital/horizon; reliability reflects computed data."""
    app, _ = _build_app(tmp_path)
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        r_small = await client.post(
            f"{settings.api_prefix}/grow/recommend",
            json={"capital": 1000.0, "horizon": "6M", "risk_persona": "Balanced"},
        )
        r_large_6m = await client.post(
            f"{settings.api_prefix}/grow/recommend",
            json={"capital": 100000.0, "horizon": "6M", "risk_persona": "Balanced"},
        )
        r_large_12m = await client.post(
            f"{settings.api_prefix}/grow/recommend",
            json={"capital": 100000.0, "horizon": "12M", "risk_persona": "Balanced"},
        )
        assert r_small.status_code == 200
        assert r_large_6m.status_code == 200
        assert r_large_12m.status_code == 200

        sav_small = r_small.json()["trust_card"]["disintermediation_savings"]["estimated_annual_savings_rupees"]
        sav_large_6m = r_large_6m.json()["trust_card"]["disintermediation_savings"]["estimated_annual_savings_rupees"]
        sav_large_12m = r_large_12m.json()["trust_card"]["disintermediation_savings"]["estimated_annual_savings_rupees"]

        expected_small = round(1000.0 * 0.02 * (180 / 365.0), 2)
        assert sav_small == pytest.approx(expected_small, abs=0.05)
        assert sav_large_6m == pytest.approx(sav_small * 100.0, rel=1e-2)
        assert sav_large_12m == pytest.approx(100000.0 * 0.02, rel=1e-2)

        # Model reliability must be derived from empirical returns (not frozen at 59.5 for 6M)
        hit_6m = r_large_6m.json()["trust_card"]["model_reliability"]["backtested_hit_rate_pct"]
        assert hit_6m != 59.5

    # Explicit empirical_hit_rate_pct must be honored by build_trust_card_pillars
    tc = build_trust_card_pillars(
        regime=MarketRegimeType.LOW_VOLATILITY_BULL,
        regime_confidence=0.80,
        allocations={"RELIANCE": 0.5, "TCS": 0.5},
        capital=1000.0,
        horizon="6M",
        risk_persona=RiskPersona.BALANCED,
        stress_drawdown_pct=-6.0,
        empirical_hit_rate_pct=61.4,
    )
    assert tc.model_reliability.backtested_hit_rate_pct == pytest.approx(61.4, abs=0.1)
    assert tc.disintermediation_savings.estimated_annual_savings_rupees == pytest.approx(
        round(1000.0 * 0.02 * (180 / 365.0), 2), abs=0.05
    )

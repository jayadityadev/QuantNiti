"""GrowService domain orchestrator for AI Portfolio Basket recommendations."""

from datetime import datetime, timezone
from typing import Dict, List, Optional
import uuid
import pandas as pd

from app.schemas.market import AssetClass
from app.schemas.regime import MarketRegimeType
from app.schemas.forecast import MultiHorizonGrowthForecast
from app.schemas.basket import (
    BasketAllocationItem,
    BasketRecommendationResponse,
    RiskPersona,
    horizon_to_days,
    parse_horizon_months,
)
from app.data.service import MarketDataService, MarketDataUnavailableError
from app.ml.forecasting.factors import extract_stock_factors
from app.ml.forecasting.service import ExploreService
from app.ml.forecasting.suitability import compute_regime_suitability
from app.ml.portfolio.allocation import DiscreteAllocationEngine
from app.ml.portfolio.growth_calculator import (
    build_benchmark_comparisons,
    build_trust_card_pillars,
    calculate_basket_growth_projections,
    compute_empirical_directional_hit_rate,
    interpolate_forecast_cone,
)
from app.ml.portfolio.hrp import (
    HRPOptimizer,
    apply_weight_caps,
    compute_diversification_ratio,
    compute_portfolio_cvar,
)
from app.ml.regime.service import RegimeService
from app.universe import (
    get_esg_badge,
    get_esg_score_for_symbol,
    get_universe_metadata,
)


class GrowService:
    """Core domain service for AI Portfolio Basket Recommendation Engine and Trust Card."""

    def __init__(
        self,
        market_service: MarketDataService,
        regime_service: Optional[RegimeService] = None,
        explore_service: Optional[ExploreService] = None,
        hrp_optimizer: Optional[HRPOptimizer] = None,
        allocator: Optional[DiscreteAllocationEngine] = None,
    ):
        self.market_service = market_service
        self.regime_service = regime_service or RegimeService(market_service=market_service)
        self.explore_service = explore_service or ExploreService(
            market_service=market_service, regime_service=self.regime_service
        )
        self.hrp_optimizer = hrp_optimizer or HRPOptimizer()
        self.allocator = allocator or DiscreteAllocationEngine()

    def recommend_basket(
        self,
        capital: float = 50000.0,
        horizon: str = "6M",
        risk_persona: RiskPersona = RiskPersona.BALANCED,
    ) -> BasketRecommendationResponse:
        """Synthesize optimized AI Portfolio Basket, 3-tier growth scenarios, and Trust Card."""
        if capital < 1000.0 or capital > 10000000.0:
            raise ValueError(f"Capital ₹{capital:,.2f} is out of allowable range [₹1,000, ₹1,00,00,000]")

        clean_h, horizon_months = parse_horizon_months(horizon)
        horizon_days = horizon_to_days(clean_h)

        # 1. Current Market Regime
        regime_info = self.regime_service.get_current_regime()
        active_regime = regime_info.regime
        regime_conf = regime_info.confidence

        # 2. Select Candidate Universe with Sector Diversification (Pre-rank by fast factors)
        universe_meta = get_universe_metadata(include_benchmarks=False)
        index_df = self.market_service.get_history("^NSEI")

        scored_candidates = []
        factors_map = {}

        for item in universe_meta:
            sym = item["symbol"]
            try:
                stock_df = self.market_service.get_history(sym)
                if stock_df.empty or len(stock_df) < 50:
                    continue

                factors = extract_stock_factors(stock_df, index_df)
                suit = compute_regime_suitability(factors, active_regime=active_regime)
                factors_map[sym] = factors

                # Composite score based on persona
                if risk_persona == RiskPersona.CONSERVATIVE:
                    vol = factors.get("realized_vol_30d", 0.20)
                    score = suit.score - (vol * 50.0)
                elif risk_persona == RiskPersona.AGGRESSIVE:
                    mom = factors.get("momentum_6m", 0.0)
                    score = suit.score + (mom * 50.0)
                elif risk_persona == RiskPersona.ESG_CONSCIOUS:
                    esg_meta = get_esg_score_for_symbol(sym)
                    esg_comp = float(esg_meta["esg_composite"]) if esg_meta and "esg_composite" in esg_meta else 50.0
                    score = (0.55 * suit.score) + (0.45 * esg_comp) - (15.0 if esg_comp < 55.0 else 0.0)
                else:  # BALANCED
                    score = suit.score

                scored_candidates.append({
                    "symbol": sym,
                    "name": item["name"],
                    "sector": item["sector"],
                    "asset_class": item.get("asset_class", AssetClass.EQUITY),
                    "score": score,
                    "suitability_score": suit.score,
                })
            except (MarketDataUnavailableError, ValueError, LookupError):
                continue

        scored_candidates.sort(key=lambda x: x["score"], reverse=True)

        # Pick top 6–8 candidate stocks enforcing max 2 per sector
        selected_candidates = []
        sector_counts: Dict[str, int] = {}
        for cand in scored_candidates:
            sec = cand["sector"]
            if sector_counts.get(sec, 0) < 2:
                selected_candidates.append(cand)
                sector_counts[sec] = sector_counts.get(sec, 0) + 1
            if len(selected_candidates) >= 7:
                break

        # In High-Volatility Bear regimes, guarantee at least one safe-haven Commodity ETF (e.g. Gold/Silver) participates
        if active_regime == MarketRegimeType.HIGH_VOLATILITY_BEAR or risk_persona == RiskPersona.CONSERVATIVE:
            has_commodity = any(
                c.get("asset_class") == AssetClass.COMMODITY_ETF or c.get("sector") == "Commodities"
                for c in selected_candidates
            )
            if not has_commodity:
                top_commodity = next(
                    (c for c in scored_candidates if c.get("asset_class") == AssetClass.COMMODITY_ETF or c.get("sector") == "Commodities"),
                    None,
                )
                if top_commodity:
                    if len(selected_candidates) >= 7:
                        selected_candidates[-1] = top_commodity
                    else:
                        selected_candidates.append(top_commodity)

        if len(selected_candidates) < 4:
            # Fallback if sector limit was too strict
            selected_candidates = scored_candidates[:6]

        if not selected_candidates:
            raise MarketDataUnavailableError(
                "Insufficient market history to construct an optimized portfolio basket."
            )

        # Generate growth forecasts and fetch quotes ONLY for selected candidates
        stock_forecasts: Dict[str, MultiHorizonGrowthForecast] = {}
        valid_candidates = []
        for cand in selected_candidates:
            sym = cand["symbol"]
            try:
                quote = self.market_service.get_latest_quote(sym)
                fc = self.explore_service.get_growth_forecast(sym)
                cand["current_price"] = quote.current_price
                cand["forecast"] = fc
                stock_forecasts[sym] = fc
                valid_candidates.append(cand)
            except (MarketDataUnavailableError, ValueError, LookupError):
                continue

        selected_candidates = valid_candidates
        if not selected_candidates:
            raise MarketDataUnavailableError(
                "Insufficient market quotes or forecasts to construct an optimized portfolio basket."
            )

        selected_symbols = [c["symbol"] for c in selected_candidates]

        # 3. Build returns DataFrame for HRP optimization and empirical reliability
        returns_dict = {}
        for sym in selected_symbols:
            df = self.market_service.get_history(sym)
            if "daily_return" in df.columns:
                ret_s = df["daily_return"].dropna()
            elif "return_pct" in df.columns:
                ret_s = df["return_pct"].dropna()
            else:
                ret_s = df["close"].pct_change().dropna()
            returns_dict[sym] = ret_s

        full_returns_df = pd.DataFrame(returns_dict).dropna()
        if full_returns_df.empty:
            raise MarketDataUnavailableError(
                "Insufficient aligned return history to optimize portfolio weights."
            )
        returns_df = full_returns_df.iloc[-250:]

        # 4. HRP Optimization with tail-risk diagnostics
        raw_weights, port_cvar, port_dr, dendrogram = self.hrp_optimizer.optimize_with_diagnostics(
            returns_df=returns_df,
            risk_persona=risk_persona,
        )

        # Filter negligible weights, re-apply persona concentration caps, and recompute risk diagnostics
        pruned_weights = {k: v for k, v in raw_weights.items() if v >= 0.03}
        if not pruned_weights:
            pruned_weights = dict(raw_weights)
        if len(returns_df.columns) >= 5:
            cap = self.hrp_optimizer.PERSONA_MAX_CAPS.get(risk_persona, 0.22)
            norm_weights = apply_weight_caps(pruned_weights, cap)
        else:
            tot_w = sum(pruned_weights.values())
            norm_weights = {k: float(v / tot_w) for k, v in pruned_weights.items()} if tot_w > 0 else pruned_weights

        if not norm_weights:
            raise MarketDataUnavailableError(
                "Unable to compute valid portfolio weights from available market data."
            )

        port_cvar = compute_portfolio_cvar(returns_df, norm_weights, confidence=0.95)
        port_dr = compute_diversification_ratio(returns_df, norm_weights)

        # 5. Discrete Allocation Engine (whole shares & cash buffer, with optional LIQUIDBEES residual sweep)
        prices_map = {c["symbol"]: c["current_price"] for c in selected_candidates if c["symbol"] in norm_weights}
        liquidbees_price: Optional[float] = None
        if "LIQUIDBEES" not in prices_map:
            try:
                lb_quote = self.market_service.get_latest_quote("LIQUIDBEES")
                if lb_quote.current_price > 0:
                    liquidbees_price = float(lb_quote.current_price)
            except Exception:
                liquidbees_price = None

        discrete_res = self.allocator.allocate(
            weights=norm_weights,
            prices=prices_map,
            capital=capital,
            liquidbees_price=liquidbees_price,
        )

        allocations: List[BasketAllocationItem] = []
        for cand in selected_candidates:
            sym = cand["symbol"]
            if sym not in norm_weights:
                continue
            w = round(norm_weights[sym], 4)
            target_amt = round(w * capital, 2)
            price = cand["current_price"]
            shares = discrete_res.shares.get(sym, 0)
            allocated_amt = discrete_res.allocated_amounts.get(sym, 0.0)
            act_w = discrete_res.actual_weights.get(sym, 0.0)

            _, growth_base_pct, _ = interpolate_forecast_cone(cand["forecast"], horizon_months)
            esg_meta = get_esg_score_for_symbol(sym)
            esg_comp = float(esg_meta["esg_composite"]) if esg_meta and "esg_composite" in esg_meta else 50.0

            allocations.append(
                BasketAllocationItem(
                    symbol=sym,
                    name=cand["name"],
                    sector=cand["sector"],
                    weight=w,
                    target_amount=target_amt,
                    shares_approx=shares,
                    shares=shares,
                    allocated_amount=allocated_amt,
                    actual_weight=act_w,
                    current_price=price,
                    growth_base_pct=round(growth_base_pct, 2),
                    regime_suitability_score=cand["suitability_score"],
                    asset_class=str(cand.get("asset_class", "EQUITY")),
                    esg_composite=esg_comp,
                )
            )

        if not any(a.symbol != "LIQUIDBEES" and a.weight > 0.0 for a in allocations):
            raise MarketDataUnavailableError(
                "Unable to construct non-empty basket allocations from available market data."
            )

        # Append LIQUIDBEES residual sweep position if allocated
        lb_shares = discrete_res.shares.get("LIQUIDBEES", 0)
        if lb_shares > 0 and "LIQUIDBEES" not in norm_weights and liquidbees_price is not None:
            allocations.append(
                BasketAllocationItem(
                    symbol="LIQUIDBEES",
                    name="Nippon India ETF Liquid BeES",
                    sector="Cash / Liquid ETF",
                    weight=0.0,
                    target_amount=0.0,
                    shares_approx=lb_shares,
                    shares=lb_shares,
                    allocated_amount=discrete_res.allocated_amounts.get("LIQUIDBEES", 0.0),
                    actual_weight=discrete_res.actual_weights.get("LIQUIDBEES", 0.0),
                    current_price=liquidbees_price,
                    growth_base_pct=round(6.8 * (horizon_days / 365.0), 2),
                    regime_suitability_score=100.0,
                    asset_class=AssetClass.FIXED_INCOME,
                    esg_composite=50.0,
                )
            )

        # Sort allocations by weight descending
        allocations.sort(key=lambda x: x.weight, reverse=True)

        # 6. Portfolio-Level Weighted ESG Conscience Metrics
        portfolio_esg_score = round(sum(a.weight * (a.esg_composite if a.esg_composite is not None else 50.0) for a in allocations), 2)
        portfolio_esg_badge = get_esg_badge(portfolio_esg_score)

        env_sum = sum(a.weight * float((get_esg_score_for_symbol(a.symbol) or {}).get("esg_environment", 50.0)) for a in allocations)
        soc_sum = sum(a.weight * float((get_esg_score_for_symbol(a.symbol) or {}).get("esg_social", 50.0)) for a in allocations)
        gov_sum = sum(a.weight * float((get_esg_score_for_symbol(a.symbol) or {}).get("esg_governance", 50.0)) for a in allocations)

        portfolio_esg_breakdown = {
            "esg_environment": round(env_sum, 2),
            "esg_social": round(soc_sum, 2),
            "esg_governance": round(gov_sum, 2),
        }

        # 7. Rupee Growth Projections (3 Scenarios)
        projections = calculate_basket_growth_projections(
            allocations=norm_weights,
            stock_forecasts=stock_forecasts,
            capital=capital,
            horizon=clean_h,
            risk_persona=risk_persona,
            regime=active_regime,
        )

        # 8. 4-Pillar Explainable AI Trust Card
        emp_hit_rate, emp_lookback_years = compute_empirical_directional_hit_rate(
            full_returns_df, norm_weights, horizon_months
        )
        trust_card = build_trust_card_pillars(
            regime=active_regime,
            regime_confidence=regime_conf,
            allocations=norm_weights,
            capital=capital,
            horizon=clean_h,
            risk_persona=risk_persona,
            stress_drawdown_pct=projections.max_stress_drawdown_pct,
            empirical_hit_rate_pct=emp_hit_rate,
            lookback_years=emp_lookback_years,
        )
        if capital < 25000.0 or discrete_res.cash_buffer_pct > 15.0:
            trust_card.regime_context.summary += (
                f" Minimum-capital suitability note: ₹{capital:,.0f} capital with "
                f"{discrete_res.cash_buffer_pct:.1f}% unallocated cash may incur integer-share "
                f"rounding drag; ₹25,000+ is recommended for full diversification."
            )

        # 9. Benchmark Comparisons (Basket vs NIFTY 50 vs 7% Bank FD)
        # NIFTY baseline return estimate
        nifty_days = horizon_days
        nifty_annual_baseline = 12.0 if active_regime == MarketRegimeType.LOW_VOLATILITY_BULL else 5.0
        nifty_horizon_return = round(nifty_annual_baseline * (nifty_days / 365.0), 2)

        benchmark_comparisons = build_benchmark_comparisons(
            basket_base_return_pct=projections.base.expected_return_pct,
            nifty_base_return_pct=nifty_horizon_return,
            capital=capital,
            horizon=clean_h,
            stress_drawdown_pct=projections.max_stress_drawdown_pct,
        )

        basket_id = f"bsk_{uuid.uuid4().hex[:8]}"
        now_str = datetime.now(timezone.utc).isoformat()

        return BasketRecommendationResponse(
            basket_id=basket_id,
            capital=capital,
            horizon=clean_h,
            risk_persona=risk_persona,
            active_regime=active_regime,
            created_at=now_str,
            allocations=allocations,
            growth_projections=projections,
            trust_card=trust_card,
            benchmark_comparisons=benchmark_comparisons,
            total_invested=discrete_res.total_invested,
            unallocated_cash=discrete_res.unallocated_cash,
            cash_buffer_pct=discrete_res.cash_buffer_pct,
            portfolio_esg_score=portfolio_esg_score,
            portfolio_esg_badge=portfolio_esg_badge,
            portfolio_esg_breakdown=portfolio_esg_breakdown,
            cvar_95_pct=port_cvar,
            diversification_ratio=port_dr,
            cluster_dendrogram=dendrogram,
        )

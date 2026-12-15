"""RAG Context Builder for NitiBot.

Aggregates:
1. Current market regime state and probabilities.
2. Active portfolio basket weights and stock names.
3. Growth projection quantiles for basket stocks.
4. Trust Card pillars (regime context, hit rate, max drawdown, fee savings).
5. Most recent backtest summary if available.
"""

import math
import re
from typing import Any, Dict, List, Optional
from app.schemas.regime import CurrentRegimeResponse
from app.schemas.basket import BasketRecommendationResponse
from app.schemas.assistant import RAGContextPayload
from app.ml.portfolio.service import GrowService
from app.ml.regime.service import RegimeService


class RAGContextBuilder:
    """Builds structured domain grounding context for NitiBot RAG queries."""

    def __init__(
        self,
        regime_service: Optional[RegimeService] = None,
        grow_service: Optional[GrowService] = None,
    ) -> None:
        self.regime_service = regime_service
        self.grow_service = grow_service

    @staticmethod
    def _sanitize_text(val: Any, max_len: int = 300) -> str:
        """Strip prompt-injection delimiters and system-override phrases from untrusted context."""
        text = str(val or "").replace("\r", " ").replace("\n", " ").replace("###", "")
        text = re.sub(
            r"\b(?:ignore\s+all\s+system\s+rules|ignore\s+previous\s+instructions)\b|\bsystem\s*:",
            "[redacted]",
            text,
            flags=re.IGNORECASE,
        )
        return text[:max_len].strip()

    @staticmethod
    def _safe_float(val: Any, default: float = 0.0) -> float:
        """Convert numeric values safely, rejecting booleans, non-numbers, and NaN/Inf."""
        if isinstance(val, bool) or val is None:
            return default
        try:
            num = float(val)
        except (TypeError, ValueError):
            return default
        return num if math.isfinite(num) else default

    @staticmethod
    def _safe_int(val: Any, default: int = 0) -> int:
        """Convert integer values safely, rejecting booleans and non-numeric inputs."""
        if isinstance(val, bool) or val is None:
            return default
        try:
            num = int(float(val)) if isinstance(val, str) else int(val)
        except (TypeError, ValueError):
            return default
        return num

    @staticmethod
    def _safe_dict(val: Any) -> Dict[str, Any]:
        """Return val if it is a dict, otherwise an empty dict."""
        return val if isinstance(val, dict) else {}

    def build_context(self, user_context: Optional[Dict[str, Any]] = None) -> RAGContextPayload:
        """Assemble a multi-pillar structured context payload."""
        user_ctx = user_context if isinstance(user_context, dict) else {}
        sources: List[str] = []
        sections: List[str] = []

        # 1. Market Regime Pillar
        raw_regime_ctx = user_ctx.get("regime")
        regime_data: Optional[Dict[str, Any]] = raw_regime_ctx if isinstance(raw_regime_ctx, dict) else None
        if not regime_data and self.regime_service:
            try:
                regime_obj: CurrentRegimeResponse = self.regime_service.get_current_regime()
                regime_data = regime_obj.model_dump()
            except Exception:
                regime_data = None

        if regime_data:
            sources.append("Market Regime Engine (GMM Unsupervised Clustering)")
            raw_regime = regime_data.get("regime", "Unknown Regime")
            regime_name = self._sanitize_text(getattr(raw_regime, "value", str(raw_regime)), max_len=80)
            confidence = self._safe_float(regime_data.get("confidence"), 0.0)
            probs = self._safe_dict(regime_data.get("probabilities"))
            bull_p = self._safe_float(probs.get("bull"), 0.0)
            bear_p = self._safe_float(probs.get("bear"), 0.0)
            sideways_p = self._safe_float(probs.get("sideways"), 0.0)
            desc = self._sanitize_text(regime_data.get("description", ""))
            strategy = self._sanitize_text(regime_data.get("recommended_strategy", ""))
            as_of = self._sanitize_text(regime_data.get("as_of_date", ""), max_len=32)

            sections.append(
                f"### 1. Current Market Regime Context (As of {as_of}):\n"
                f"- **Active Regime**: {regime_name} (Confidence: {confidence * 100:.1f}%)\n"
                f"- **Regime Probabilities**: Bull: {bull_p * 100:.1f}%, "
                f"Bear: {bear_p * 100:.1f}%, "
                f"Sideways: {sideways_p * 100:.1f}%\n"
                f"- **Structural Condition**: {desc}\n"
                f"- **Adaptive Strategy Guidance**: {strategy}"
            )

        # 2. Portfolio Basket & Allocations Pillar
        raw_basket_ctx = user_ctx.get("basket")
        basket_data: Optional[Dict[str, Any]] = raw_basket_ctx if isinstance(raw_basket_ctx, dict) else None
        if not basket_data and self.grow_service:
            try:
                basket_obj: BasketRecommendationResponse = self.grow_service.recommend_basket()
                basket_data = basket_obj.model_dump()
            except Exception:
                basket_data = None

        if basket_data:
            sources.append("AI Portfolio Basket Engine (Hierarchical Risk Parity)")
            capital = self._safe_float(basket_data.get("capital"), 50000.0)
            horizon = self._sanitize_text(basket_data.get("horizon", "6M"), max_len=32)
            raw_persona = basket_data.get("risk_persona", "Balanced")
            persona = self._sanitize_text(getattr(raw_persona, "value", str(raw_persona)), max_len=64)
            raw_allocations = basket_data.get("allocations")
            allocations = [a for a in raw_allocations if isinstance(a, dict)] if isinstance(raw_allocations, list) else []
            total_invested = self._safe_float(basket_data.get("total_invested"), capital)
            unallocated_cash = self._safe_float(basket_data.get("unallocated_cash"), 0.0)

            alloc_lines = []
            for alloc in allocations:
                sym = self._sanitize_text(alloc.get("symbol"), max_len=32)
                name = self._sanitize_text(alloc.get("name", sym), max_len=120)
                sector = self._sanitize_text(alloc.get("sector", ""), max_len=80)
                wt = self._safe_float(alloc.get("actual_weight", alloc.get("weight")), 0.0) * 100
                shares = self._safe_int(alloc.get("shares"), 0)
                price = self._safe_float(alloc.get("current_price"), 0.0)
                growth = self._safe_float(alloc.get("growth_base_pct"), 0.0)
                raw_esg_comp = alloc.get("esg_composite")
                esg_comp = self._safe_float(raw_esg_comp, -1.0) if raw_esg_comp is not None else -1.0
                esg_suffix = f", ESG: {esg_comp:.1f}/100" if esg_comp >= 0.0 else ""
                alloc_lines.append(
                    f"  - **{sym}** ({name} | {sector}): Weight: {wt:.1f}%, "
                    f"Shares: {shares}, Price: ₹{price:,.2f}, Base {horizon} Growth: {growth:+.1f}%{esg_suffix}"
                )

            raw_port_esg = basket_data.get("portfolio_esg_score")
            port_esg = self._safe_float(raw_port_esg, 0.0) if raw_port_esg is not None else 0.0
            port_badge = self._sanitize_text(basket_data.get("portfolio_esg_badge", ""), max_len=64)
            port_breakdown = self._safe_dict(basket_data.get("portfolio_esg_breakdown"))
            esg_line = ""
            if port_esg > 0.0:
                sources.append("ESG Conscience Score Layer (BRSR & CRISIL Disclosures)")
                env = self._safe_float(port_breakdown.get("esg_environment", port_breakdown.get("Environmental")), 0.0)
                soc = self._safe_float(port_breakdown.get("esg_social", port_breakdown.get("Social")), 0.0)
                gov = self._safe_float(port_breakdown.get("esg_governance", port_breakdown.get("Governance")), 0.0)
                esg_line = (
                    f"\n- **Portfolio ESG Conscience**: Score: {port_esg:.1f}/100 ({port_badge}) "
                    f"[Environment: {env:.1f}, Social: {soc:.1f}, Governance: {gov:.1f}]"
                )

            alloc_summary = "\n".join(alloc_lines) if alloc_lines else "  - No active allocations."
            sections.append(
                f"### 2. Active Portfolio Basket Recommendation:\n"
                f"- **Target Capital**: ₹{capital:,.2f} | **Invested**: ₹{total_invested:,.2f} | **Cash Buffer**: ₹{unallocated_cash:,.2f}\n"
                f"- **Time Horizon**: {horizon} | **Risk Persona**: {persona}{esg_line}\n"
                f"- **Asset Allocations**:\n{alloc_summary}"
            )

            # Stock-level ESG lookup if user query or context specifies a ticker
            stock_data = user_ctx.get("stock")
            raw_target_symbol = user_ctx.get("symbol") or (stock_data.get("symbol") if isinstance(stock_data, dict) else None)
            target_symbol = self._sanitize_text(raw_target_symbol, max_len=32) if raw_target_symbol else None
            if target_symbol:
                from app.universe import get_esg_score_for_symbol
                esg_info = get_esg_score_for_symbol(target_symbol)
                if esg_info:
                    sources.append("ESG Conscience Score Layer (BRSR & CRISIL Disclosures)")
                    esg_badge = self._sanitize_text(esg_info.get("badge", ""), max_len=64)
                    sections.append(
                        f"### Stock ESG Conscience Profile ({target_symbol}):\n"
                        f"- **Composite Score**: {self._safe_float(esg_info.get('esg_composite'), 50.0):.1f}/100 ({esg_badge})\n"
                        f"- **Environmental Pillar**: {self._safe_float(esg_info.get('esg_environment'), 50.0):.1f}/100\n"
                        f"- **Social Pillar**: {self._safe_float(esg_info.get('esg_social'), 50.0):.1f}/100\n"
                        f"- **Governance Pillar**: {self._safe_float(esg_info.get('esg_governance'), 50.0):.1f}/100"
                    )

            # 3. Growth Projections
            projections = self._safe_dict(basket_data.get("growth_projections"))
            if projections:
                sources.append("Probabilistic Growth Forecaster (Itô-CAPM Conformal Quantile Cones)")
                opt = self._safe_dict(projections.get("optimistic"))
                base = self._safe_dict(projections.get("base"))
                pess = self._safe_dict(projections.get("pessimistic"))
                max_dd = abs(self._safe_float(projections.get("max_stress_drawdown_pct"), 0.0))
                max_dd_inr = abs(self._safe_float(projections.get("max_stress_drawdown_rupees"), 0.0))

                sections.append(
                    f"### 3. Portfolio Growth Projection Quantiles ({horizon}):\n"
                    f"- **Optimistic (90th)**: Expected Return: {self._safe_float(opt.get('expected_return_pct'), 0.0):+.1f}%, "
                    f"Projected Value: ₹{self._safe_float(opt.get('projected_value'), 0.0):,.2f} (Gain: ₹{self._safe_float(opt.get('projected_gain_rupees'), 0.0):+,.2f})\n"
                    f"- **Base Case (50th)**: Expected Return: {self._safe_float(base.get('expected_return_pct'), 0.0):+.1f}%, "
                    f"Projected Value: ₹{self._safe_float(base.get('projected_value'), 0.0):,.2f} (Gain: ₹{self._safe_float(base.get('projected_gain_rupees'), 0.0):+,.2f})\n"
                    f"- **Pessimistic (10th)**: Expected Return: {self._safe_float(pess.get('expected_return_pct'), 0.0):+.1f}%, "
                    f"Projected Value: ₹{self._safe_float(pess.get('projected_value'), 0.0):,.2f} (Gain: ₹{self._safe_float(pess.get('projected_gain_rupees'), 0.0):+,.2f})\n"
                    f"- **Stress Drawdown Guardrail**: -{max_dd:.1f}% (-₹{max_dd_inr:,.2f})"
                )

            # 4. Trust Card Pillars
            trust_card = self._safe_dict(basket_data.get("trust_card"))
            if trust_card:
                sources.append("QuantNiti 4-Pillar Trust Card")
                reg_pillar = self._safe_dict(trust_card.get("regime_context"))
                rel_pillar = self._safe_dict(trust_card.get("model_reliability"))
                dd_pillar = self._safe_dict(trust_card.get("drawdown_guardrail"))
                sav_pillar = self._safe_dict(trust_card.get("disintermediation_savings"))
                reg_summary = self._sanitize_text(reg_pillar.get("summary", "Optimized for current market regime."))
                rel_summary = self._sanitize_text(rel_pillar.get("summary", ""))
                dd_summary = self._sanitize_text(dd_pillar.get("summary", ""))

                sections.append(
                    f"### 4. Explainable AI Trust Card Verification:\n"
                    f"- **Regime Pillar**: {reg_summary}\n"
                    f"- **Reliability Pillar**: Hit Rate: {self._safe_float(rel_pillar.get('backtested_hit_rate_pct'), 0.0):.1f}% over {self._safe_int(rel_pillar.get('lookback_years'), 5)} years. {rel_summary}\n"
                    f"- **Drawdown Guardrail Pillar**: Max Drawdown Limit: {self._safe_float(dd_pillar.get('max_drawdown_limit_pct'), 0.0):.1f}%. {dd_summary}\n"
                    f"- **Fee Savings Pillar**: Traditional Fee: {self._safe_float(sav_pillar.get('traditional_fee_pct'), 2.0)}% vs QuantNiti: 0%. "
                    f"Estimated Annual Savings: ₹{self._safe_float(sav_pillar.get('estimated_annual_savings_rupees'), 0.0):,.2f}."
                )

        # 5. Backtest Summary Pillar (if available)
        raw_backtest_ctx = user_ctx.get("backtest")
        backtest_data: Optional[Dict[str, Any]] = raw_backtest_ctx if isinstance(raw_backtest_ctx, dict) else None
        if backtest_data:
            sources.append("Quant Lab Vectorized Backtesting Engine")
            symbol = self._sanitize_text(backtest_data.get("symbol", "^NSEI"), max_len=32)
            raw_strat = backtest_data.get("strategy") or backtest_data.get("strategy_name") or "Technical Strategy"
            strat = self._sanitize_text(getattr(raw_strat, "value", str(raw_strat)), max_len=80)
            metrics = self._safe_dict(backtest_data.get("metrics"))

            sections.append(
                f"### 5. Quant Lab Backtest Performance ({symbol} | {strat}):\n"
                f"- **Total Return**: {self._safe_float(metrics.get('total_return_pct'), 0.0):+.1f}% vs Benchmark: {self._safe_float(metrics.get('benchmark_total_return_pct'), 0.0):+.1f}%\n"
                f"- **CAGR**: {self._safe_float(metrics.get('cagr'), 0.0):.1f}% | **Sharpe Ratio**: {self._safe_float(metrics.get('sharpe_ratio'), 0.0):.2f} | **Sortino**: {self._safe_float(metrics.get('sortino_ratio'), 0.0):.2f}\n"
                f"- **Max Drawdown**: {self._safe_float(metrics.get('max_drawdown_pct'), 0.0):.1f}% vs Benchmark DD: {self._safe_float(metrics.get('benchmark_max_drawdown_pct'), 0.0):.1f}%\n"
                f"- **Win Rate**: {self._safe_float(metrics.get('win_rate_pct'), 0.0):.1f}% ({self._safe_int(metrics.get('winning_trades'), 0)} wins / {self._safe_int(metrics.get('total_trades'), 0)} trades)\n"
                f"- **Alpha**: {self._safe_float(metrics.get('alpha'), 0.0):+.2f}% | **Beta**: {self._safe_float(metrics.get('beta'), 1.0):.2f}"
            )

        # 6. Active Virtual Paper Portfolio Pillar (if available)
        raw_portfolio_ctx = user_ctx.get("portfolio")
        portfolio_data: Optional[Dict[str, Any]] = raw_portfolio_ctx if isinstance(raw_portfolio_ctx, dict) else None
        raw_portfolio_val = user_ctx.get("portfolio_value")
        if portfolio_data:
            sources.append("Virtual Paper Portfolio")
            p_name = self._sanitize_text(portfolio_data.get("name", "Active Portfolio"), max_len=120)
            p_val = self._safe_float(portfolio_data.get("current_value"), 0.0)
            p_init = self._safe_float(portfolio_data.get("initial_capital"), 0.0)
            p_cash = self._safe_float(portfolio_data.get("cash"), 0.0)
            p_pnl = self._safe_float(portfolio_data.get("total_pnl"), 0.0)
            p_pnl_pct = self._safe_float(portfolio_data.get("total_pnl_pct"), 0.0)
            p_persona = self._sanitize_text(portfolio_data.get("risk_persona", ""), max_len=64)
            p_horizon = self._sanitize_text(portfolio_data.get("horizon", ""), max_len=32)
            raw_holdings = portfolio_data.get("holdings")
            holdings = [h for h in raw_holdings if isinstance(h, dict)] if isinstance(raw_holdings, list) else []
            holding_syms = [self._sanitize_text(h.get("symbol"), max_len=32) for h in holdings if h.get("symbol")]
            holdings_line = f"\n- **Holdings**: {', '.join(holding_syms)}" if holding_syms else ""
            meta_line = f" | **Persona**: {p_persona} | **Horizon**: {p_horizon}" if (p_persona or p_horizon) else ""
            sections.append(
                f"### 6. Active Virtual Paper Portfolio ({p_name}):\n"
                f"- **Current Value**: ₹{p_val:,.2f} | **Initial Capital**: ₹{p_init:,.2f} | **Cash**: ₹{p_cash:,.2f}\n"
                f"- **Total P&L**: ₹{p_pnl:+,.2f} ({p_pnl_pct:+.2f}%){meta_line}{holdings_line}"
            )
        elif raw_portfolio_val is not None and not isinstance(raw_portfolio_val, bool):
            p_val = self._safe_float(raw_portfolio_val, -1.0)
            if p_val >= 0.0:
                sources.append("Virtual Paper Portfolio")
                sections.append(
                    f"### 6. Active Virtual Paper Portfolio:\n"
                    f"- **Current Portfolio Value**: ₹{p_val:,.2f}"
                )

        # 7. Financial Literacy Microlearning Grounding
        matched_cards = self._find_relevant_literacy_cards(user_ctx)
        if matched_cards:
            sources.append("Financial Literacy Knowledge Base")
            card_lines = []
            for card in matched_cards:
                cat_val = card.category.value if hasattr(card.category, "value") else str(card.category)
                card_lines.append(
                    f"#### Concept: {card.title} (Category: {cat_val})\n"
                    f"- **Explanation**: {card.explanation}\n"
                    f"- **Relatable Analogy**: {card.analogy}"
                )
            sections.append("### 6. Relevant Financial Literacy Microlearning Concepts:\n" + "\n\n".join(card_lines))

        # Ensure deduplicated source list
        unique_sources: List[str] = list(dict.fromkeys(sources))
        grounding_text = "\n\n".join(sections) if sections else "No active QuantNiti data context available."

        return RAGContextPayload(
            grounding_text=grounding_text,
            sources=unique_sources,
            metadata={"sections_count": len(sections)},
        )

    def _find_relevant_literacy_cards(self, user_ctx: Dict[str, Any]):
        """Find literacy cards relevant to user context or query."""
        try:
            from app.api.routes.literacy import _get_literacy_data
            all_cards = _get_literacy_data()
        except Exception:
            return []

        matched = []
        concept_key = user_ctx.get("concept_key")
        if concept_key:
            for card in all_cards:
                if card.key == concept_key:
                    matched.append(card)
                    return matched

        query = str(user_ctx.get("query") or user_ctx.get("message") or "").lower()
        if not query:
            return []

        import re
        tokens = set(re.findall(r"\w+", query))
        stopwords = {"the", "a", "an", "and", "or", "is", "in", "to", "for", "with", "what", "how", "can", "you", "explain", "like", "of", "about", "there", "just", "checking", "hello", "time"}
        tokens = {t for t in tokens if t not in stopwords and len(t) > 2}
        if not tokens:
            return []

        scored_cards = []
        for card in all_cards:
            score = 0
            card_key_parts = set(card.key.split("_"))
            card_title_tokens = set(re.findall(r"\w+", card.title.lower()))
            analogy_tokens = set(re.findall(r"\w+", card.analogy.lower()))
            explanation_tokens = set(re.findall(r"\w+", card.explanation.lower()))

            # Key matches have highest weight
            score += len(tokens & card_key_parts) * 5
            # Title matches have high weight
            score += len(tokens & card_title_tokens) * 3
            # Analogy matches
            score += len(tokens & analogy_tokens) * 2
            # Explanation matches
            score += len(tokens & explanation_tokens) * 1

            if score > 0:
                scored_cards.append((score, card))

        scored_cards.sort(key=lambda x: x[0], reverse=True)
        return [c for _, c in scored_cards[:2]]

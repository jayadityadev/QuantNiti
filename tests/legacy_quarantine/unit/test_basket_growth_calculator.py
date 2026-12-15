"""Quarantined unit tests for Basket Trust Card Calculator (hardcoded hit-rate & ₹500 savings floor — P0-3)."""

import pytest
from app.schemas.regime import MarketRegimeType
from app.schemas.basket import RiskPersona
from app.ml.portfolio.growth_calculator import build_trust_card_pillars


def test_build_trust_card_pillars():
    """Trust Card must contain all 4 explainability pillars."""
    capital = 100000.0
    trust_card = build_trust_card_pillars(
        regime=MarketRegimeType.LOW_VOLATILITY_BULL,
        regime_confidence=0.82,
        allocations={"RELIANCE": 0.5, "TCS": 0.5},
        capital=capital,
        horizon="6M",
        risk_persona=RiskPersona.BALANCED,
        stress_drawdown_pct=-6.5,
    )

    # Pillar 1: Regime Context
    assert trust_card.regime_context.regime == MarketRegimeType.LOW_VOLATILITY_BULL
    assert trust_card.regime_context.confidence == 0.82
    assert "Low-Volatility Bull" in trust_card.regime_context.summary

    # Pillar 2: Model Reliability / Hit Rate (realistic walk-forward OOS range 50–75%)
    assert 50.0 <= trust_card.model_reliability.backtested_hit_rate_pct <= 75.0
    assert trust_card.model_reliability.lookback_years >= 3

    # Pillar 3: Drawdown Guardrail
    assert trust_card.drawdown_guardrail.max_drawdown_limit_pct == -6.5
    assert trust_card.drawdown_guardrail.stress_loss_rupees == pytest.approx(-6500.0, rel=1e-4)

    # Pillar 4: Disintermediation Savings (0% commission vs 2.0% traditional wealth fee)
    assert trust_card.disintermediation_savings.commission_fee_pct == 0.0
    assert trust_card.disintermediation_savings.traditional_fee_pct >= 1.5
    assert trust_card.disintermediation_savings.estimated_annual_savings_rupees > 0.0

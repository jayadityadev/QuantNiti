"""AI portfolio basket and trust card schemas."""

from enum import Enum
import re
from typing import Any, Dict, List, Optional, Tuple
from pydantic import BaseModel, Field, field_validator

from app.schemas.regime import MarketRegimeType

_PRESET_HORIZON_DAYS: Dict[str, int] = {
    "1M": 30,
    "3M": 90,
    "6M": 180,
    "12M": 365,
}
_HORIZON_PATTERN = re.compile(r"^(\d+)M$")


def parse_horizon_months(horizon: str) -> Tuple[str, int]:
    """Normalize and validate an investment horizon string in [1M, 36M]."""
    raw = str(horizon).strip().upper().replace(" ", "")
    if raw.endswith("MONTHS"):
        raw = raw[:-6] + "M"
    elif raw.endswith("MONTH"):
        raw = raw[:-5] + "M"
    match = _HORIZON_PATTERN.match(raw)
    if not match:
        raise ValueError(
            f"Invalid horizon '{horizon}'. Allowed values are 1M to 36M (1 to 36 months)."
        )
    months = int(match.group(1))
    if months < 1 or months > 36:
        raise ValueError(
            f"Invalid horizon '{horizon}'. Allowed values are 1M to 36M (1 to 36 months)."
        )
    return f"{months}M", months


def horizon_to_days(horizon: str) -> int:
    """Convert a validated horizon (1M–36M) to calendar days."""
    clean_h, months = parse_horizon_months(horizon)
    if clean_h in _PRESET_HORIZON_DAYS:
        return _PRESET_HORIZON_DAYS[clean_h]
    return int(round(months * 365.0 / 12.0))


class RiskPersona(str, Enum):
    CONSERVATIVE = "Conservative"
    BALANCED = "Balanced"
    AGGRESSIVE = "Aggressive"
    ESG_CONSCIOUS = "ESG-Conscious"


class BasketAllocationItem(BaseModel):
    symbol: str
    name: str
    sector: str
    weight: float = Field(..., ge=0.0, le=1.0)
    target_amount: float
    shares_approx: int = 0
    shares: int = 0
    allocated_amount: float = 0.0
    actual_weight: float = 0.0
    current_price: float
    growth_base_pct: float
    regime_suitability_score: float
    asset_class: Optional[str] = "EQUITY"
    esg_composite: Optional[float] = None


class RupeeGrowthTier(BaseModel):
    tier: str  # "Optimistic (90th)", "Base Case (50th)", "Pessimistic (10th)"
    expected_return_pct: float
    projected_value: float
    projected_gain_rupees: float


class BasketGrowthProjections(BaseModel):
    capital: float
    horizon: str  # "1M", "3M", "6M", "12M"
    optimistic: RupeeGrowthTier
    base: RupeeGrowthTier
    pessimistic: RupeeGrowthTier
    max_stress_drawdown_pct: float
    max_stress_drawdown_rupees: float


class TrustCardPillarRegime(BaseModel):
    regime: MarketRegimeType
    confidence: float
    summary: str


class TrustCardPillarReliability(BaseModel):
    backtested_hit_rate_pct: float
    lookback_years: int
    summary: str


class TrustCardPillarDrawdown(BaseModel):
    max_drawdown_limit_pct: float
    stress_loss_rupees: float
    summary: str


class TrustCardPillarSavings(BaseModel):
    commission_fee_pct: float
    traditional_fee_pct: float
    estimated_annual_savings_rupees: float
    summary: str


class TrustCardPillars(BaseModel):
    regime_context: TrustCardPillarRegime
    model_reliability: TrustCardPillarReliability
    drawdown_guardrail: TrustCardPillarDrawdown
    disintermediation_savings: TrustCardPillarSavings


class BenchmarkComparisonItem(BaseModel):
    name: str  # "AI Optimized Basket", "NIFTY 50 Benchmark", "7% Bank Fixed Deposit"
    projected_return_pct: float
    projected_value: float
    projected_gain_rupees: float
    drawdown_risk_label: str
    summary: str


class BasketRecommendationRequest(BaseModel):
    capital: float = Field(default=50000.0, ge=1000.0, le=10000000.0)
    horizon: str = Field(default="6M", description="Investment timeframe, e.g. 1M, 3M, 6M, 12M")
    risk_persona: RiskPersona = Field(default=RiskPersona.BALANCED)

    @field_validator("horizon")
    @classmethod
    def validate_horizon(cls, v: str) -> str:
        clean, _ = parse_horizon_months(v)
        return clean


class BasketRecommendationResponse(BaseModel):
    basket_id: str
    capital: float
    horizon: str
    risk_persona: RiskPersona
    active_regime: MarketRegimeType
    created_at: str
    allocations: List[BasketAllocationItem]
    growth_projections: BasketGrowthProjections
    trust_card: TrustCardPillars
    benchmark_comparisons: List[BenchmarkComparisonItem]
    total_invested: float = 0.0
    unallocated_cash: float = 0.0
    cash_buffer_pct: float = 0.0
    portfolio_esg_score: float = 0.0
    portfolio_esg_badge: str = "🟡 Moderate ESG"
    portfolio_esg_breakdown: Dict[str, float] = Field(default_factory=dict)
    cvar_95_pct: Optional[float] = None
    diversification_ratio: Optional[float] = None
    cluster_dendrogram: Optional[Dict[str, Any]] = None

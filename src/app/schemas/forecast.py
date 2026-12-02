"""Growth forecast and stock intelligence schemas."""

from typing import Dict, List, Optional
from pydantic import BaseModel, Field

from app.schemas.market import ESGScoreResponse
from app.schemas.regime import MarketRegimeType


class HorizonForecastCone(BaseModel):
    horizon: str  # "1M", "3M", "6M", "12M"
    days: int
    pessimistic_pct: float  # 10th percentile
    base_pct: float         # 50th percentile
    optimistic_pct: float   # 90th percentile
    pessimistic_price: float
    base_price: float
    optimistic_price: float
    conformal_coverage_pct: Optional[float] = 80.0
    factor_attributions: Optional[Dict[str, float]] = None


class MultiHorizonGrowthForecast(BaseModel):
    symbol: str
    current_price: float
    as_of_date: str
    m1: HorizonForecastCone
    m3: HorizonForecastCone
    m6: HorizonForecastCone
    m12: HorizonForecastCone


class StockFactorSnapshot(BaseModel):
    rsi_14: float
    macd: float
    macd_hist: float
    bollinger_pct_b: float
    ema_20_50_spread: float
    ema_50_200_spread: float
    momentum_1m: float
    momentum_3m: float
    momentum_6m: float
    momentum_12m: float
    realized_vol_30d: float
    realized_vol_90d: float
    max_drawdown_1y: float
    beta: float
    alpha_annualized: float
    market_correlation: float


class RegimeSuitability(BaseModel):
    score: float = Field(..., ge=0.0, le=100.0)
    badge: str
    primary_regime: MarketRegimeType
    description: str


class BenchmarkComparison(BaseModel):
    stock_3y_return: float
    benchmark_3y_return: float
    alpha: float
    beta: float
    correlation: float


class StockPeerSummary(BaseModel):
    symbol: str
    name: str
    sector: str
    current_price: float
    day_change_pct: float
    base_growth_6m: float


class StockIntelligenceProfile(BaseModel):
    symbol: str
    name: str
    sector: str
    current_price: float
    day_change: float
    day_change_pct: float
    day_high: float
    day_low: float
    week_52_high: Optional[float] = None
    week_52_low: Optional[float] = None
    volume: float
    as_of_date: str
    forecast: MultiHorizonGrowthForecast
    suitability: RegimeSuitability
    factors: StockFactorSnapshot
    benchmark_comparison: BenchmarkComparison
    peers: List[StockPeerSummary]
    esg: Optional[ESGScoreResponse] = None


class ExploreStockSummary(BaseModel):
    symbol: str
    name: str
    sector: str
    current_price: float
    day_change: float
    day_change_pct: float
    growth_6m_base_pct: float
    growth_6m_optimistic_pct: float
    growth_6m_pessimistic_pct: float
    regime_suitability_score: float
    regime_badge: str
    volume: float
    asset_class: Optional[str] = "EQUITY"
    esg_composite: Optional[float] = None
    esg_badge: Optional[str] = None

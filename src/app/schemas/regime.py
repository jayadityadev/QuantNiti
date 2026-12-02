"""Market regime schemas."""

from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class MarketRegimeType(str, Enum):
    LOW_VOLATILITY_BULL = "Low-Volatility Bull"
    HIGH_VOLATILITY_BEAR = "High-Volatility Bear"
    SIDEWAYS_CONSOLIDATION = "Sideways Consolidation"


class RegimeProbabilities(BaseModel):
    bull: float = Field(..., ge=0.0, le=1.0)
    bear: float = Field(..., ge=0.0, le=1.0)
    sideways: float = Field(..., ge=0.0, le=1.0)


class MarkovTransitionStats(BaseModel):
    transition_matrix: Dict[str, Dict[str, float]] = Field(default_factory=dict)
    expected_durations_days: Dict[str, float] = Field(default_factory=dict)
    stationary_distribution: Dict[str, float] = Field(default_factory=dict)
    hurst_exponent: float = 0.50
    market_memory: str = "Random Walk"
    next_day_forecast: Dict[str, float] = Field(default_factory=dict)


class CurrentRegimeResponse(BaseModel):
    regime: MarketRegimeType
    regime_id: int
    probabilities: RegimeProbabilities
    confidence: float
    metrics: Dict[str, float]
    description: str
    recommended_strategy: str
    as_of_date: str
    markov_analysis: Optional[MarkovTransitionStats] = None


class RegimeHistoricalPoint(BaseModel):
    date: str
    regime: MarketRegimeType
    regime_id: int
    probabilities: RegimeProbabilities
    close_price: float
    realized_volatility: float


class RegimeHistoryResponse(BaseModel):
    start_date: str
    end_date: str
    count: int
    regime_distribution: Dict[str, float]
    data: List[RegimeHistoricalPoint]


class RegimeTrainResponse(BaseModel):
    samples_trained: int
    start_date: str
    end_date: str
    trained_at: str
    converged: bool

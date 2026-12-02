"""Strategy backtesting and shootout schemas."""

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator

from app.schemas.regime import MarketRegimeType


class StrategyType(str, Enum):
    BUY_AND_HOLD = "Buy & Hold"
    MA_CROSSOVER = "Moving Average Crossover"
    RSI_MEAN_REVERSION = "RSI Mean Reversion"
    BOLLINGER_BANDS = "Bollinger Band Breakout"
    DUAL_MOMENTUM = "Dual Momentum"


class BacktestTrade(BaseModel):
    entry_date: str
    exit_date: str
    entry_price: float
    exit_price: float
    shares: float
    return_pct: float
    pnl: float
    bars_held: int
    trade_type: str = "LONG"


class BacktestDataPoint(BaseModel):
    date: str
    close_price: float
    signal: float
    strategy_equity: float
    benchmark_equity: float
    drawdown_pct: float
    regime: Optional[MarketRegimeType] = None


class BacktestMetrics(BaseModel):
    initial_capital: float
    final_equity: float
    total_return_pct: float
    cagr: float
    annualized_volatility: float
    sharpe_ratio: float
    sortino_ratio: float
    max_drawdown_pct: float
    calmar_ratio: float
    win_rate_pct: float
    profit_factor: float
    total_trades: int
    winning_trades: int
    losing_trades: int
    avg_trade_return_pct: float
    benchmark_total_return_pct: float
    benchmark_cagr: float
    benchmark_max_drawdown_pct: float
    alpha: float
    beta: float


class RegimePerformanceBreakdown(BaseModel):
    regime: MarketRegimeType
    days_count: int
    strategy_return_pct: float
    benchmark_return_pct: float
    sharpe_ratio: float
    max_drawdown_pct: float
    win_rate_pct: float


class BacktestRequest(BaseModel):
    symbol: str = Field(default="^NSEI", description="NSE Symbol or Index")
    strategy: StrategyType = Field(default=StrategyType.BUY_AND_HOLD)
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    initial_capital: float = Field(default=100000.0, ge=1000.0, le=100000000.0)
    cost_bps: float = Field(default=15.0, ge=0.0, le=100.0, description="Transaction fee in basis points")
    slippage_bps: float = Field(default=5.0, ge=0.0, le=100.0, description="Slippage in basis points")
    parameters: Optional[Dict[str, Any]] = None

    @field_validator("strategy", mode="before")
    @classmethod
    def parse_strategy(cls, v: Any) -> Any:
        if isinstance(v, StrategyType):
            return v
        s = str(v).strip().lower().replace("_", "").replace(" ", "").replace("&", "and")
        for st in StrategyType:
            cand = st.value.lower().replace("_", "").replace(" ", "").replace("&", "and")
            cand_name = st.name.lower().replace("_", "")
            if s == cand or s == cand_name:
                return st
        return v


class BacktestResponse(BaseModel):
    backtest_id: str
    symbol: str
    name: str
    strategy: StrategyType
    start_date: str
    end_date: str
    initial_capital: float
    metrics: BacktestMetrics
    equity_curve: List[BacktestDataPoint]
    trades: List[BacktestTrade]
    regime_breakdown: List[RegimePerformanceBreakdown]
    parameters_used: Dict[str, Any]


class StrategyComparisonRow(BaseModel):
    strategy: str
    strategy_key: str
    total_return_pct: Optional[float] = None
    cagr: Optional[float] = None
    sharpe_ratio: Optional[float] = None
    max_drawdown_pct: Optional[float] = None
    win_rate_pct: Optional[float] = None
    profit_factor: Optional[float] = None
    final_equity: Optional[float] = None
    error: Optional[str] = None


class BacktestCompareResponse(BaseModel):
    symbol: str
    name: str
    initial_capital: float
    active_regime: str
    recommended_strategy: str
    recommended_strategy_key: str
    recommendation_reason: str
    strategies: List[StrategyComparisonRow]


class ShootoutBestInClass(BaseModel):
    cagr: bool = False
    sharpe_ratio: bool = False
    sortino_ratio: bool = False
    max_drawdown: bool = False
    calmar_ratio: bool = False
    win_rate: bool = False


class ShootoutStrategyItem(BaseModel):
    id: str
    name: str
    strategy_type: str
    color: str
    cagr: float
    sharpe_ratio: float
    sortino_ratio: float
    max_drawdown_pct: float
    calmar_ratio: float
    win_rate_pct: float
    total_return_pct: float
    final_equity: float
    best_in_class: Optional[ShootoutBestInClass] = None


class ShootoutResponse(BaseModel):
    shootout_id: str
    symbol: str
    name: str
    initial_capital: float
    active_regime: str
    strategies: List[ShootoutStrategyItem]
    normalized_curves: List[Dict[str, Any]]
    best_in_class_summary: Optional[Dict[str, str]] = None

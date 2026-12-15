"""Virtual portfolio and rebalance schemas."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, PrivateAttr

from app.schemas.regime import MarketRegimeType
from app.schemas.basket import RiskPersona


class PortfolioHolding(BaseModel):
    symbol: str
    name: str
    sector: str
    shares: int
    buy_price: float
    current_price: float
    invested_amount: float
    current_value: float
    unrealized_pnl: float
    unrealized_pnl_pct: float
    weight: float
    target_weight: Optional[float] = None
    prev_close_price: Optional[float] = None
    pnl_1d: float = 0.0
    pnl_1d_pct: float = 0.0


class BenchmarkComparisonLive(BaseModel):
    portfolio_return_pct: float
    # None when there is no NIFTY close from the portfolio's creation date to measure from (it was created today)
    nifty_return_pct: Optional[float]
    bank_fd_return_pct: float
    alpha_vs_nifty: Optional[float]
    alpha_vs_fd: float


class PortfolioState(BaseModel):
    portfolio_id: str
    name: str
    initial_capital: float
    cash: float
    invested_capital: float
    current_value: float
    total_pnl: float
    total_pnl_pct: float
    pnl_1d: float = 0.0
    pnl_1d_pct: float = 0.0
    max_drawdown_pct: float = 0.0
    holdings: List[PortfolioHolding]
    benchmark_comparison: Optional[BenchmarkComparisonLive] = None
    initial_regime: MarketRegimeType
    current_regime: MarketRegimeType
    risk_persona: RiskPersona
    horizon: str
    created_at: str
    as_of_date: str
    _persisted_updated_at: Optional[str] = PrivateAttr(default=None)


class RebalanceItemDiff(BaseModel):
    symbol: str
    name: str
    sector: str
    current_weight: float
    target_weight: float
    weight_diff: float
    current_shares: int
    target_shares: int
    shares_diff: int
    action: str  # "BUY", "SELL", "HOLD"
    current_price: float
    estimated_amount: float
    rationale: str


class RebalanceAlert(BaseModel):
    portfolio_id: str
    is_rebalance_recommended: bool
    previous_regime: MarketRegimeType
    new_regime: MarketRegimeType
    trigger_reason: str
    summary: str
    items: List[RebalanceItemDiff]
    estimated_friction_inr: float = 0.0
    friction_bps: float = 0.0


class BrokerOrderItem(BaseModel):
    symbol: str
    exchange: str = "NSE"
    action: str  # "BUY", "SELL"
    quantity: int
    price: float
    order_type: str = "MARKET"
    product_type: str = "CNC"
    estimated_total: float


class BrokerOrderSheet(BaseModel):
    portfolio_id: str
    total_orders: int
    total_estimated_amount: float
    orders: List[BrokerOrderItem]
    zerodha_csv_text: str
    groww_clipboard_text: str
    generated_at: str
    total_invested: float = 0.0
    unallocated_cash: float = 0.0


class CreatePortfolioRequest(BaseModel):
    name: str = Field(default="My AI Portfolio", min_length=1)
    capital: float = Field(default=50000.0, ge=1000.0, le=100000000.0)
    basket_id: Optional[str] = None
    horizon: str = Field(default="6M", description="Investment timeframe, e.g. 1M, 6M, 12M or custom months")
    risk_persona: RiskPersona = Field(default=RiskPersona.BALANCED)
    custom_allocations: Optional[List[Dict[str, Any]]] = None

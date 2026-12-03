"""Live tick streaming, smart alert and push subscription schemas."""

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class MarketTick(BaseModel):
    symbol: str
    price: float
    change: float
    change_pct: float
    high: float
    low: float
    volume: float
    timestamp: str
    previous_close: Optional[float] = None
    is_synthetic: bool = False
    provenance: Optional[str] = "live"


class SmartAlertType(str, Enum):
    REGIME_TRANSITION = "REGIME_TRANSITION"
    PORTFOLIO_DRIFT = "PORTFOLIO_DRIFT"
    RSI_EXTREME = "RSI_EXTREME"
    DRAWDOWN_BREACH = "DRAWDOWN_BREACH"
    WEEK_52_HIGH = "WEEK_52_HIGH"
    FACTOR_ANOMALY = "FACTOR_ANOMALY"


class AlertSeverity(str, Enum):
    INFO = "INFO"
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class SmartAlert(BaseModel):
    id: str
    type: SmartAlertType
    severity: AlertSeverity
    title: str
    message: str
    timestamp: str
    symbol: Optional[str] = None
    portfolio_id: Optional[str] = None
    metric_value: Optional[float] = None
    threshold_value: Optional[float] = None
    trust_card_context: Optional[str] = None
    read: bool = False


class SmartAlertsResponse(BaseModel):
    alerts: List[SmartAlert]
    total: int
    unread_count: int


class EvaluateAlertsResponse(BaseModel):
    evaluated_at: str
    new_alerts_count: int
    alerts: List[SmartAlert]


class PushSubscriptionKeys(BaseModel):
    p256dh: str = Field(..., min_length=1, max_length=256)
    auth: str = Field(..., min_length=1, max_length=256)


class PushSubscriptionRequest(BaseModel):
    endpoint: str = Field(..., min_length=1, max_length=2048)
    keys: PushSubscriptionKeys

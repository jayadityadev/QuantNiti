"""Market data schemas: universe, quotes, history, ESG scores."""

from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class AssetClass(str, Enum):
    EQUITY = "EQUITY"
    COMMODITY_ETF = "COMMODITY_ETF"
    SECTORAL = "SECTORAL"
    FIXED_INCOME = "FIXED_INCOME"


class UniverseStock(BaseModel):
    symbol: str
    name: str
    sector: str
    is_benchmark: bool = False
    asset_class: str = "EQUITY"
    esg_composite: Optional[float] = None
    esg_environment: Optional[float] = None
    esg_social: Optional[float] = None
    esg_governance: Optional[float] = None


class ESGScoreResponse(BaseModel):
    symbol: str
    name: str
    sector: str
    esg_composite: float
    esg_environment: float
    esg_social: float
    esg_governance: float
    badge: str
    source: str = "BRSR / CRISIL ESG / NSE Sustainability"


class OHLCVBar(BaseModel):
    date: str
    open: float
    high: float
    low: float
    close: float
    adj_close: float
    volume: float
    return_pct: Optional[float] = None
    log_return: Optional[float] = None
    cumulative_return: Optional[float] = None


class StockQuote(BaseModel):
    symbol: str
    name: str
    sector: str
    current_price: float
    day_change: float
    day_change_pct: float
    day_high: float
    day_low: float
    volume: float
    timestamp: str
    previous_close: Optional[float] = None
    week_52_high: Optional[float] = None
    week_52_low: Optional[float] = None
    is_synthetic: bool = False
    provenance: Optional[str] = "live"


class MarketHistoryResponse(BaseModel):
    symbol: str
    name: str
    sector: str
    count: int
    start_date: str
    end_date: str
    data: List[OHLCVBar]
    is_synthetic: bool = False
    provenance: Optional[str] = "live"


class ReturnsMatrixResponse(BaseModel):
    symbols: List[str]
    start_date: str
    end_date: str
    dates: List[str]
    returns: Dict[str, List[float]]


class SyncResult(BaseModel):
    total_symbols: int
    successful_symbols: int
    failed_symbols: List[str] = Field(default_factory=list)
    cache_path: str
    synced_at: str

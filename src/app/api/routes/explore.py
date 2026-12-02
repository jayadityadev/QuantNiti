"""Explore Tab REST API Routes for Stock Intelligence and Multi-Horizon Forecasts."""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Path, Query

from app.api.deps import ExploreServiceDep
from app.core.models import (
    ESGScoreResponse,
    ExploreStockSummary,
    MultiHorizonGrowthForecast,
    StockIntelligenceProfile,
)
from app.universe import is_valid_symbol, normalize_symbol

router = APIRouter(prefix="/explore", tags=["Explore & Stock Intelligence"])


@router.get("/stocks", response_model=List[ExploreStockSummary])
def list_explore_stocks(
    service: ExploreServiceDep,
    sector: Optional[str] = Query(None, max_length=50, description="Filter stocks by sector name"),
    search: Optional[str] = Query(None, max_length=50, description="Search stocks by symbol or company name"),
    asset_class: Optional[str] = Query(None, max_length=30, description="Filter stocks by asset class (EQUITY, COMMODITY_ETF, SECTORAL)"),
):
    """List all universe assets with quotes, 6M growth projections, and regime suitability."""
    return service.list_explore_stocks(sector=sector, search=search, asset_class=asset_class)


@router.get("/profile/{symbol}", response_model=StockIntelligenceProfile)
def get_stock_profile(
    service: ExploreServiceDep,
    symbol: str = Path(..., max_length=30, description="Stock symbol"),
):
    """Retrieve 360-degree Stock Intelligence Profile including multi-horizon forecast cones and factors."""
    canonical = normalize_symbol(symbol)
    if not is_valid_symbol(canonical):
        raise HTTPException(status_code=404, detail=f"Symbol '{symbol}' not found in NIFTY 50 universe")

    return service.get_stock_profile(canonical)


@router.get("/forecast/{symbol}", response_model=MultiHorizonGrowthForecast)
def get_growth_forecast(
    service: ExploreServiceDep,
    symbol: str = Path(..., max_length=30, description="Stock symbol"),
):
    """Retrieve multi-horizon probabilistic return cones (1M, 3M, 6M, 12M) with quantile percentiles."""
    canonical = normalize_symbol(symbol)
    if not is_valid_symbol(canonical):
        raise HTTPException(status_code=404, detail=f"Symbol '{symbol}' not found in NIFTY 50 universe")

    return service.get_growth_forecast(canonical)


@router.get("/{ticker}/esg", response_model=ESGScoreResponse)
@router.get("/esg/{ticker}", response_model=ESGScoreResponse)
def get_ticker_esg(
    service: ExploreServiceDep,
    ticker: str = Path(..., max_length=30, description="Stock ticker"),
):
    """Retrieve ESG score triplet (Environment, Social, Governance) and composite for a given ticker."""
    canonical = normalize_symbol(ticker)
    if not is_valid_symbol(canonical):
        raise HTTPException(status_code=404, detail=f"Symbol '{ticker}' not found in NIFTY 50 universe")

    esg = service.get_esg_score(canonical)
    if not esg:
        raise HTTPException(status_code=404, detail=f"ESG data not found for symbol '{ticker}'")
    return esg

"""Market Data REST API Routes."""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.api.deps import MarketServiceDep
from app.auth.dependencies import require_admin
from app.schemas.market import (
    MarketHistoryResponse,
    OHLCVBar,
    ReturnsMatrixResponse,
    StockQuote,
    SyncResult,
    UniverseStock,
)
from app.universe import is_valid_symbol, normalize_symbol, _SYMBOL_MAP

router = APIRouter(prefix="/market", tags=["Market Data"])


class SyncRequest(BaseModel):
    symbols: Optional[List[str]] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None


@router.get("/universe", response_model=List[UniverseStock])
def get_universe(
    service: MarketServiceDep,
    include_benchmarks: bool = Query(True, description="Include ^NSEI and ^INDIAVIX"),
    include_expanded: bool = Query(True, description="Include expanded multi-asset universe (ETFs, Defense, Metals)"),
    sector: Optional[str] = Query(None, description="Filter universe by sector name"),
):
    """Retrieve universe constituents and benchmarks."""
    stocks = service.get_universe(include_benchmarks=include_benchmarks, include_expanded=include_expanded)
    if sector:
        stocks = [s for s in stocks if s.sector.lower() == sector.strip().lower()]
    return stocks


@router.get("/history", response_model=MarketHistoryResponse)
def get_history(
    service: MarketServiceDep,
    symbol: str = Query(..., description="Stock symbol (e.g. RELIANCE, TCS, ^NSEI)"),
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
    force_refresh: bool = Query(False, description="Bypass local cache and re-fetch"),
):
    """Retrieve historical daily OHLCV bars and returns for a symbol."""
    canonical = normalize_symbol(symbol)
    if not is_valid_symbol(canonical):
        raise HTTPException(status_code=404, detail=f"Symbol '{symbol}' not found in NIFTY 50 universe")

    df = service.get_history(canonical, start_date=start_date, end_date=end_date, force_refresh=force_refresh)
    if df.empty:
        raise HTTPException(status_code=404, detail=f"No price history found for '{symbol}'")

    meta = _SYMBOL_MAP.get(canonical, {"name": canonical, "sector": "Unknown"})

    bars: List[OHLCVBar] = []
    for dt, row in df.iterrows():
        date_str = dt.strftime("%Y-%m-%d") if hasattr(dt, "strftime") else str(dt)[:10]
        bars.append(
            OHLCVBar(
                date=date_str,
                open=round(float(row["open"]), 2),
                high=round(float(row["high"]), 2),
                low=round(float(row["low"]), 2),
                close=round(float(row["close"]), 2),
                adj_close=round(float(row["adj_close"]), 2),
                volume=float(row["volume"]),
                return_pct=round(float(row["daily_return"]), 5) if "daily_return" in row else None,
                log_return=round(float(row["log_return"]), 5) if "log_return" in row else None,
                cumulative_return=round(float(row["cumulative_return"]), 5) if "cumulative_return" in row else None,
            )
        )

    start_str = bars[0].date if bars else (start_date or "")
    end_str = bars[-1].date if bars else (end_date or "")

    is_synthetic = bool(df.attrs.get("is_synthetic", False))
    provenance = str(df.attrs.get("provenance", "yahoo_finance_live"))

    return MarketHistoryResponse(
        symbol=canonical,
        name=meta.get("name", canonical),
        sector=meta.get("sector", "Unknown"),
        count=len(bars),
        start_date=start_str,
        end_date=end_str,
        data=bars,
        is_synthetic=is_synthetic,
        provenance=provenance,
    )


@router.get("/quote/{symbol}", response_model=StockQuote)
def get_quote(
    service: MarketServiceDep,
    symbol: str,
):
    """Retrieve real-time/latest quote and day statistics."""
    canonical = normalize_symbol(symbol)
    if not is_valid_symbol(canonical):
        raise HTTPException(status_code=404, detail=f"Symbol '{symbol}' not found in NIFTY 50 universe")

    return service.get_latest_quote(canonical)


@router.get("/returns", response_model=ReturnsMatrixResponse)
def get_returns_matrix(
    service: MarketServiceDep,
    symbols: str = Query(..., description="Comma-separated list of symbols (e.g. RELIANCE,TCS,INFY)"),
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
):
    """Retrieve aligned daily returns matrix for multiple assets."""
    symbol_list = [s.strip() for s in symbols.split(",") if s.strip()]
    if not symbol_list:
        raise HTTPException(status_code=400, detail="Must provide at least one valid symbol")
    if len(symbol_list) > 100:
        raise HTTPException(status_code=400, detail="Maximum 100 symbols allowed in returns matrix")

    aligned_df = service.get_aligned_dataset(symbol_list, start_date=start_date, end_date=end_date, field="adj_close")
    if aligned_df.empty:
        raise HTTPException(status_code=404, detail="No aligned data found for specified symbols and range")

    # Compute daily return on aligned prices
    returns_df = aligned_df.pct_change().fillna(0.0)

    dates = [
        dt.strftime("%Y-%m-%d") if hasattr(dt, "strftime") else str(dt)[:10]
        for dt in returns_df.index
    ]
    returns_dict = {
        col: [round(float(val), 5) for val in returns_df[col].tolist()]
        for col in returns_df.columns
    }

    start_str = dates[0] if dates else (start_date or "")
    end_str = dates[-1] if dates else (end_date or "")

    return ReturnsMatrixResponse(
        symbols=list(returns_df.columns),
        start_date=start_str,
        end_date=end_str,
        dates=dates,
        returns=returns_dict,
    )


@router.post("/sync", response_model=SyncResult, dependencies=[Depends(require_admin)])
def sync_universe(
    service: MarketServiceDep,
    payload: Optional[SyncRequest] = None,
):
    """Trigger ingestion and caching for universe stocks. Operator only (X-Admin-Key)."""
    syms = payload.symbols if payload and payload.symbols else None
    if syms and len(syms) > 100:
        raise HTTPException(status_code=400, detail="Maximum 100 symbols allowed per sync batch")
    start = payload.start_date if payload else None
    end = payload.end_date if payload else None

    return service.sync_universe(symbols=syms, start_date=start, end_date=end)

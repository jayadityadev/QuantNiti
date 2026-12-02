"""Quant Lab Technical Strategy Backtesting API endpoints."""

from typing import Optional
from fastapi import APIRouter, Depends, Query

from app.api.deps import BacktestServiceDep, value_errors_as_bad_request
from app.schemas.backtest import (
    BacktestCompareResponse,
    BacktestRequest,
    BacktestResponse,
    ShootoutResponse,
)

router = APIRouter(tags=["Quant Lab Backtesting Studio"])


@router.post(
    "/backtest/run",
    response_model=BacktestResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Execute Technical Strategy Backtest",
    description="Simulates technical trading strategies on historical data with metrics and regime attribution.",
)
def run_backtest_post(
    payload: BacktestRequest,
    service: BacktestServiceDep,
) -> BacktestResponse:
    """Run technical strategy backtest via POST body."""
    return service.run_backtest(
        symbol=payload.symbol,
        strategy=payload.strategy,
        start_date=payload.start_date,
        end_date=payload.end_date,
        initial_capital=payload.initial_capital,
        cost_bps=payload.cost_bps,
        slippage_bps=payload.slippage_bps,
        parameters=payload.parameters,
    )


@router.get(
    "/backtest/compare",
    response_model=BacktestCompareResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Compare all 5 quantitative strategies on a stock",
    description="Executes Buy & Hold, MA Crossover, RSI Reversion, Bollinger Bands, and Dual Momentum and recommends the optimal stance.",
)
def compare_strategies_get(
    service: BacktestServiceDep,
    symbol: str = Query(default="RELIANCE", min_length=1, max_length=20, description="Symbol to compare"),
    initial_capital: float = Query(default=100000.0, ge=1000.0, le=100000000.0, description="Capital"),
) -> BacktestCompareResponse:
    return service.compare_all_strategies(symbol=symbol, initial_capital=initial_capital)


@router.get(
    "/backtest/shootout",
    response_model=ShootoutResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Multi-Strategy Shootout & Comparison View (Adapted from Belltalon)",
    description="Compares 2-4 quantitative strategies side-by-side with synchronized equity curve overlay and best-in-class metrics matrix.",
)
def strategy_shootout_get(
    service: BacktestServiceDep,
    symbol: str = Query(default="RELIANCE", min_length=1, max_length=20, description="Asset symbol"),
    initial_capital: float = Query(default=100000.0, ge=1000.0, le=100000000.0, description="Capital in INR"),
    start_date: Optional[str] = Query(default=None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="End date (YYYY-MM-DD)"),
) -> ShootoutResponse:
    return service.run_strategy_shootout(
        symbol=symbol,
        initial_capital=initial_capital,
        start_date=start_date,
        end_date=end_date,
    )

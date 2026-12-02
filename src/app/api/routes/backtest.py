"""Quant Lab Technical Strategy Backtesting API endpoints."""

from typing import Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api.deps import BacktestServiceDep, value_errors_as_bad_request
from app.core.models import (
    BacktestCompareResponse,
    BacktestRequest,
    BacktestResponse,
    ShootoutResponse,
)
from app.ml.backtest.service import resolve_strategy_enum

router = APIRouter(tags=["Quant Lab Backtesting Studio"])


class StrategyCompareRequest(BaseModel):
    symbol: str = Field(default="RELIANCE", min_length=1, max_length=20, description="Stock symbol to compare")
    initial_capital: float = Field(default=100000.0, ge=1000.0, le=100000000.0, description="Capital in INR")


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
    "/backtest/run",
    response_model=BacktestResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Execute Technical Strategy Backtest (GET query parameters)",
)
def run_backtest_get(
    service: BacktestServiceDep,
    symbol: str = Query(default="^NSEI", description="NSE Symbol or Index"),
    strategy: str = Query(default="BUY_AND_HOLD", description="Strategy type"),
    start_date: Optional[str] = Query(default=None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="End date (YYYY-MM-DD)"),
    initial_capital: float = Query(default=100000.0, ge=1000.0, le=100000000.0, description="Initial capital in INR"),
    cost_bps: float = Query(default=15.0, ge=0.0, le=100.0, description="Cost basis points"),
    slippage_bps: float = Query(default=5.0, ge=0.0, le=100.0, description="Slippage basis points"),
) -> BacktestResponse:
    """Run technical strategy backtest via GET query params."""
    return service.run_backtest(
        symbol=symbol,
        strategy=resolve_strategy_enum(strategy),
        start_date=start_date,
        end_date=end_date,
        initial_capital=initial_capital,
        cost_bps=cost_bps,
        slippage_bps=slippage_bps,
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


@router.post(
    "/backtest/compare",
    response_model=BacktestCompareResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Compare all 5 quantitative strategies on a stock (POST)",
)
def compare_strategies_post(
    payload: StrategyCompareRequest,
    service: BacktestServiceDep,
) -> BacktestCompareResponse:
    return service.compare_all_strategies(symbol=payload.symbol, initial_capital=payload.initial_capital)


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


@router.post(
    "/backtest/shootout",
    response_model=ShootoutResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Multi-Strategy Shootout & Comparison View (POST)",
)
def strategy_shootout_post(
    payload: StrategyCompareRequest,
    service: BacktestServiceDep,
) -> ShootoutResponse:
    return service.run_strategy_shootout(symbol=payload.symbol, initial_capital=payload.initial_capital)


@router.post(
    "/quant-lab/backtest",
    response_model=BacktestResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Alias for Quant Lab strategy backtest execution",
)
def run_quant_lab_backtest_alias(
    payload: BacktestRequest,
    service: BacktestServiceDep,
) -> BacktestResponse:
    """Alias for /backtest/run to support /quant-lab/backtest routing."""
    return run_backtest_post(payload=payload, service=service)

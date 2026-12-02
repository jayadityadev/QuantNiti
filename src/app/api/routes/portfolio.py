"""Virtual Paper Portfolio & Regime Rebalancing API endpoints."""

from typing import List
from fastapi import APIRouter, Depends

from app.api.deps import PortfolioServiceDep, value_errors_as_bad_request
from app.core.models import (
    BrokerOrderSheet,
    CompoundingRequest,
    CompoundingResponse,
    CreatePortfolioRequest,
    PortfolioState,
    RebalanceAlert,
)
from app.ml.portfolio.compounding_engine import generate_compounding_projection
from app.ml.simulation.service import PortfolioNotFoundError

router = APIRouter(tags=["Virtual Paper Portfolio Simulator"])


@router.post(
    "/portfolios",
    response_model=PortfolioState,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Create named goal portfolio",
    description="Initializes a live mark-to-market virtual portfolio with initial capital and recommended/custom holdings.",
)
@router.post(
    "/portfolio/create",
    response_model=PortfolioState,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Activate basket into Virtual Paper Portfolio",
    description="Initializes a live mark-to-market virtual portfolio with initial capital and recommended/custom holdings.",
)
@router.post(
    "/portfolios/activate",
    response_model=PortfolioState,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Activate basket into Virtual Paper Portfolio (alias)",
)
@router.post(
    "/portfolio/activate",
    response_model=PortfolioState,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Activate basket into Virtual Paper Portfolio (alias)",
)
def create_portfolio_endpoint(
    payload: CreatePortfolioRequest,
    service: PortfolioServiceDep,
) -> PortfolioState:
    """Create a new simulated portfolio."""
    return service.create_portfolio(payload)


@router.get(
    "/portfolios",
    response_model=List[PortfolioState],
    summary="List all user goal portfolios",
)
def list_portfolios_endpoint(
    service: PortfolioServiceDep,
) -> List[PortfolioState]:
    """Return all active goal portfolios."""
    return service.list_portfolios()


@router.get(
    "/portfolios/{portfolio_id}",
    response_model=PortfolioState,
    summary="Get live mark-to-market portfolio state",
)
@router.get(
    "/portfolio/{portfolio_id}",
    response_model=PortfolioState,
    summary="Get live mark-to-market portfolio state (alias)",
)
def get_portfolio_endpoint(
    portfolio_id: str,
    service: PortfolioServiceDep,
) -> PortfolioState:
    """Get refreshed portfolio valuation and benchmark performance."""
    return service.get_portfolio(portfolio_id)


@router.delete(
    "/portfolios/{portfolio_id}",
    summary="Delete goal portfolio",
)
@router.delete(
    "/portfolio/{portfolio_id}",
    summary="Delete goal portfolio (alias)",
)
def delete_portfolio_endpoint(
    portfolio_id: str,
    service: PortfolioServiceDep,
) -> dict:
    """Delete a virtual portfolio from persistent storage."""
    if not service.delete_portfolio(portfolio_id):
        raise PortfolioNotFoundError(portfolio_id)
    return {"deleted": True, "portfolio_id": portfolio_id}


@router.get(
    "/portfolio/{portfolio_id}/rebalance",
    response_model=RebalanceAlert,
    summary="Get Regime-Shift Rebalance diff recommendations",
)
def get_rebalance_diff_endpoint(
    portfolio_id: str,
    service: PortfolioServiceDep,
) -> RebalanceAlert:
    """Evaluate if market regime shift requires rebalancing."""
    return service.get_rebalance_diff(portfolio_id)


@router.post(
    "/portfolio/{portfolio_id}/rebalance/apply",
    response_model=PortfolioState,
    summary="Apply recommended rebalance to portfolio holdings",
)
def apply_rebalance_endpoint(
    portfolio_id: str,
    service: PortfolioServiceDep,
) -> PortfolioState:
    """Execute rebalancing and update portfolio state."""
    return service.apply_rebalance(portfolio_id)


@router.get(
    "/portfolio/{portfolio_id}/order-sheet",
    response_model=BrokerOrderSheet,
    summary="Generate 1-Click Broker Order Sheet (Zerodha CSV / Groww Text)",
)
def get_order_sheet_endpoint(
    portfolio_id: str,
    service: PortfolioServiceDep,
) -> BrokerOrderSheet:
    """Export copyable order sheet."""
    return service.get_order_sheet(portfolio_id)


@router.post(
    "/portfolio/compounding",
    response_model=CompoundingResponse,
    summary="Calculate compounding wealth projections & GBM quantile cones",
    description="Computes future values for Lump Sum, monthly SIP, and annual Step-Up SIP alongside Geometric Brownian Motion (GBM) quantile cones and Compounding Tipping Point.",
)
def calculate_compounding_endpoint(
    payload: CompoundingRequest,
    service: PortfolioServiceDep,
) -> CompoundingResponse:
    """Compute long-horizon compounding wealth projection and GBM uncertainty cones."""
    if payload.portfolio_id:
        portfolio = service.get_portfolio(payload.portfolio_id)
        # If initial_lump_sum was not specified or is 0, seed with current portfolio valuation
        if payload.initial_lump_sum <= 0.0:
            payload.initial_lump_sum = portfolio.current_value

        # Adjust default expected return & vol according to portfolio's risk persona
        if payload.expected_return_pct == 12.0:
            persona_val = getattr(portfolio.risk_persona, "value", str(portfolio.risk_persona))
            if persona_val == "Conservative":
                payload.expected_return_pct = 10.0
                payload.annual_volatility_pct = 11.0
            elif persona_val == "Aggressive":
                payload.expected_return_pct = 16.0
                payload.annual_volatility_pct = 19.0
            else:
                payload.expected_return_pct = 13.0
                payload.annual_volatility_pct = 15.0

    return generate_compounding_projection(payload)

"""Grow and AI Portfolio Basket recommendation API endpoints."""

from fastapi import APIRouter, Depends, Query

from app.api.deps import GrowServiceDep, value_errors_as_bad_request
from app.core.models import (
    BasketRecommendationRequest,
    BasketRecommendationResponse,
    RiskPersona,
)

router = APIRouter(tags=["Grow & Portfolio Baskets"])


@router.post(
    "/grow/recommend",
    response_model=BasketRecommendationResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Generate AI Portfolio Basket recommendation",
    description="Optimizes NIFTY 50 blue-chip asset allocation using Regime-Aware Hierarchical Risk Parity and returns 3-tier Rupee growth scenarios with the 4-Pillar Trust Card.",
)
def recommend_basket_post(
    payload: BasketRecommendationRequest,
    service: GrowServiceDep,
) -> BasketRecommendationResponse:
    """Generate curated AI portfolio basket via POST body."""
    return service.recommend_basket(
        capital=payload.capital,
        horizon=payload.horizon,
        risk_persona=payload.risk_persona,
    )


@router.get(
    "/grow/recommend",
    response_model=BasketRecommendationResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Generate AI Portfolio Basket recommendation (GET query parameters)",
)
def recommend_basket_get(
    service: GrowServiceDep,
    capital: float = Query(default=50000.0, ge=1000.0, le=10000000.0, description="Investment capital in INR"),
    horizon: str = Query(default="6M", description="Investment horizon"),
    risk_persona: RiskPersona = Query(default=RiskPersona.BALANCED, description="Investor risk persona"),
) -> BasketRecommendationResponse:
    """Generate curated AI portfolio basket via GET query params."""
    return service.recommend_basket(capital=capital, horizon=horizon, risk_persona=risk_persona)


@router.post(
    "/baskets/recommend",
    response_model=BasketRecommendationResponse,
    dependencies=[Depends(value_errors_as_bad_request)],
    summary="Alias for AI Portfolio Basket recommendation",
)
def recommend_basket_alias(
    payload: BasketRecommendationRequest,
    service: GrowServiceDep,
) -> BasketRecommendationResponse:
    """Alias for /grow/recommend to support /baskets/recommend routing."""
    return recommend_basket_post(payload=payload, service=service)

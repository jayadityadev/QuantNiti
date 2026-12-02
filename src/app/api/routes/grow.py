"""Grow and AI Portfolio Basket recommendation API endpoints."""

from fastapi import APIRouter, Depends

from app.api.deps import GrowServiceDep, value_errors_as_bad_request
from app.core.models import (
    BasketRecommendationRequest,
    BasketRecommendationResponse,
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

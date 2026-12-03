"""REST API routes for AI Review Verification and Testimonials (Ticket #21)."""

from fastapi import APIRouter, Path

from app.api.deps import CurrentUserDep, PortfolioServiceDep, ReviewServiceDep
from app.db.models import User
from app.ml.simulation.service import PortfolioNotFoundError, PortfolioService
from app.schemas.reviews import (
    ReviewsListResponse,
    ReviewSubmissionRequest,
    ReviewSubmissionResponse,
    ReviewTargetType,
    ReviewVerificationResult,
)

router = APIRouter(prefix="/reviews", tags=["Reviews & Testimonials"])


def _require_own_portfolio(payload: ReviewSubmissionRequest, user: User, portfolios: PortfolioService) -> None:
    """A portfolio review is about the author's own portfolio: another user's is a 404, like a missing one."""
    if payload.target_type == ReviewTargetType.PORTFOLIO and not portfolios.owns(payload.target_id, user.id):
        raise PortfolioNotFoundError(payload.target_id)


@router.post("/submit", response_model=ReviewSubmissionResponse)
def submit_review(
    payload: ReviewSubmissionRequest, service: ReviewServiceDep, user: CurrentUserDep, portfolios: PortfolioServiceDep
):
    """Submit a review as the signed-in user for automated 3-tier AI fact-checking and publication."""
    _require_own_portfolio(payload, user, portfolios)
    return service.submit_review(payload, user.id)


@router.get("/{target_type}/{target_id}", response_model=ReviewsListResponse)
def get_target_reviews(
    service: ReviewServiceDep,
    target_type: str = Path(..., description="Target type: basket, portfolio, strategy, or platform"),
    target_id: str = Path(..., description="Target identifier (e.g. balanced_6m, port-123)"),
):
    """Retrieve approved community reviews and rating summary for a target (public)."""
    try:
        t_enum = ReviewTargetType(target_type)
    except ValueError:
        t_enum = ReviewTargetType.BASKET

    return service.get_reviews(target_type=t_enum, target_id=target_id)


@router.post("/verify-preview", response_model=ReviewVerificationResult)
def preview_verification(
    payload: ReviewSubmissionRequest, service: ReviewServiceDep, user: CurrentUserDep, portfolios: PortfolioServiceDep
):
    """Run real-time fact-checking audit without persisting the review (signed-in users only)."""
    _require_own_portfolio(payload, user, portfolios)
    return service.agent.verify_review(payload, author_id=user.id)

"""REST API routes for AI Review Verification and Testimonials (Ticket #21)."""

from fastapi import APIRouter, Path

from app.api.deps import ReviewServiceDep
from app.schemas.reviews import (
    ReviewsListResponse,
    ReviewSubmissionRequest,
    ReviewSubmissionResponse,
    ReviewTargetType,
    ReviewVerificationResult,
)

router = APIRouter(prefix="/reviews", tags=["Reviews & Testimonials"])


@router.post("/submit", response_model=ReviewSubmissionResponse)
def submit_review(payload: ReviewSubmissionRequest, service: ReviewServiceDep):
    """Submit a user review for automated 3-tier AI fact-checking and publication."""
    return service.submit_review(payload)


@router.get("/{target_type}/{target_id}", response_model=ReviewsListResponse)
def get_target_reviews(
    service: ReviewServiceDep,
    target_type: str = Path(..., description="Target type: basket, portfolio, strategy, or platform"),
    target_id: str = Path(..., description="Target identifier (e.g. balanced_6m, port-123)"),
):
    """Retrieve approved community reviews and rating summary for a specific target."""
    try:
        t_enum = ReviewTargetType(target_type)
    except ValueError:
        t_enum = ReviewTargetType.BASKET

    return service.get_reviews(target_type=t_enum, target_id=target_id)


@router.post("/verify-preview", response_model=ReviewVerificationResult)
def preview_verification(payload: ReviewSubmissionRequest, service: ReviewServiceDep):
    """Run real-time fact-checking audit without persisting the review."""
    return service.agent.verify_review(payload)

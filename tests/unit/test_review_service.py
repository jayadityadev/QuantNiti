"""Unit tests for ReviewService rejection publishing invariants (Ticket #21)."""

import pytest
from app.schemas.reviews import ReviewStatus, ReviewSubmissionRequest, ReviewTargetType
from app.data.reviews_repo import ReviewRepository
from app.ml.reviews.agent import ReviewVerificationAgent
from app.ml.reviews.service import ReviewService


@pytest.fixture
def review_service(session_factory):
    repo = ReviewRepository(session_factory)
    agent = ReviewVerificationAgent(default_basket_return=12.8)
    return ReviewService(repository=repo, agent=agent)


def test_service_rejects_and_does_not_publish_exaggerated_review(review_service):
    """Verify exaggerated review is not published to community list."""
    initial_cnt = review_service.get_reviews(ReviewTargetType.BASKET, "balanced_6m").summary.total_reviews

    req = ReviewSubmissionRequest(
        target_type=ReviewTargetType.BASKET,
        target_id="balanced_6m",
        user_name="ScamGuy",
        rating=5,
        review_text="This basket made me +80% in 1 month! Buy now!",
    )
    resp = review_service.submit_review(req, "author-1")
    assert resp.is_approved is False
    assert resp.status == ReviewStatus.REJECTED

    # Total published reviews count should NOT increase
    after_cnt = review_service.get_reviews(ReviewTargetType.BASKET, "balanced_6m").summary.total_reviews
    assert after_cnt == initial_cnt

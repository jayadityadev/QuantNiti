"""Quarantined unit tests for ReviewVerificationAgent (hardcoded static ground-truth expectations — P1-6)."""

import pytest
from app.schemas.reviews import ReviewStatus, ReviewSubmissionRequest, ReviewTargetType
from app.ml.reviews.agent import ReviewVerificationAgent


@pytest.fixture
def agent():
    return ReviewVerificationAgent(default_basket_return=12.5)


def test_agent_approves_and_verifies_authentic_review(agent):
    """Verify authentic review within tolerance receives VERIFIED status and badge."""
    req = ReviewSubmissionRequest(
        target_type=ReviewTargetType.BASKET,
        target_id="balanced_6m",
        user_name="Aarav Sharma",
        rating=5,
        review_text="Disciplined allocation. Gained +13.5% over 6 months with minimal drawdown.",
    )
    res = agent.verify_review(req)
    assert res.is_approved is True
    assert res.status == ReviewStatus.VERIFIED
    assert "✅ Verified" in res.verification_badge
    assert res.tier1_passed is True
    assert res.tier2_passed is True


def test_agent_rejects_exaggerated_returns_at_tier2(agent):
    """Verify exaggerated claims (+45% in 1 month vs 12.5% actual) are rejected at Tier 2."""
    req = ReviewSubmissionRequest(
        target_type=ReviewTargetType.BASKET,
        target_id="balanced_6m",
        user_name="MoonTrader",
        rating=5,
        review_text="This basket grew by +45% in just 1 month, unbelievable!",
    )
    res = agent.verify_review(req)
    assert res.is_approved is False
    assert res.status == ReviewStatus.REJECTED
    assert res.tier1_passed is True
    assert res.tier2_passed is False
    assert "exaggerated" in res.rejection_reason.lower() or "tolerance" in res.rejection_reason.lower()


def test_agent_verifies_stock_review_within_tolerance(agent):
    """Verify stock review with legitimate return (+12.4% vs 13.1% actual on RELIANCE 6M) passes."""
    req = ReviewSubmissionRequest(
        target_type=ReviewTargetType.STOCK,
        target_id="RELIANCE",
        user_name="Aarav Sharma",
        rating=5,
        review_text="Disciplined accumulation in consolidation. Made +12.4% over 6 months with steady growth.",
        claimed_return_pct=12.4,
        claimed_duration="6M",
    )
    res = agent.verify_review(req)
    assert res.is_approved is True
    assert res.status == ReviewStatus.VERIFIED
    assert "✅ Verified" in res.verification_badge
    assert res.actual_return_pct == 13.1
    assert abs(res.return_discrepancy_pct) <= 3.0


def test_agent_rejects_exaggerated_stock_review(agent):
    """Verify exaggerated stock review (+90% in 1 month on TCS) is rejected by AI fact-checker at Tier 2."""
    req = ReviewSubmissionRequest(
        target_type=ReviewTargetType.STOCK,
        target_id="TCS",
        user_name="MoonShot",
        rating=5,
        review_text="TCS gave me +90% returns in 1 month with unbelievable price expansion.",
    )
    res = agent.verify_review(req)
    assert res.is_approved is False
    assert res.status == ReviewStatus.REJECTED
    assert res.tier1_passed is True
    assert res.tier2_passed is False
    assert res.actual_return_pct == 1.4
    assert res.claimed_return_pct == 90.0

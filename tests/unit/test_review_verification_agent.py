"""Unit tests for ReviewVerificationAgent Tier 1 & qualitative checks (Ticket #21)."""

import pytest
from app.schemas.reviews import ReviewStatus, ReviewSubmissionRequest, ReviewTargetType
from app.ml.reviews.agent import ReviewVerificationAgent


@pytest.fixture
def agent():
    return ReviewVerificationAgent()


def test_agent_blocks_tier1_spam_immediately(agent):
    """Verify spam with phone number is blocked at Tier 1 before checking ground truth."""
    req = ReviewSubmissionRequest(
        target_type=ReviewTargetType.BASKET,
        target_id="balanced_6m",
        user_name="Spammer",
        rating=5,
        review_text="Call +91 9876543210 for guaranteed 50% returns every week!",
    )
    res = agent.verify_review(req)
    assert res.is_approved is False
    assert res.status == ReviewStatus.REJECTED
    assert res.tier1_passed is False
    assert "contact" in res.rejection_reason.lower() or "phone" in res.rejection_reason.lower()


def test_agent_approves_qualitative_review(agent):
    """Verify reviews discussing user experience without returns receive qualitative badge."""
    req = ReviewSubmissionRequest(
        target_type=ReviewTargetType.BASKET,
        target_id="balanced_6m",
        user_name="Priya Patel",
        rating=4,
        review_text="Really appreciate the transparency of the Trust Card and regime rebalancing alerts.",
    )
    res = agent.verify_review(req)
    assert res.is_approved is True
    assert res.status == ReviewStatus.APPROVED
    assert "Qualitative Review" in res.verification_badge


def test_agent_blocks_stock_tipping_at_tier1(agent):
    """Verify speculative stock tipping phrases like 100x bagger are blocked at Tier 1."""
    req = ReviewSubmissionRequest(
        target_type=ReviewTargetType.STOCK,
        target_id="TCS",
        user_name="Tipster",
        rating=5,
        review_text="TCS is a 100x bagger buy now fast before breakout!",
    )
    res = agent.verify_review(req)
    assert res.is_approved is False
    assert res.status == ReviewStatus.REJECTED
    assert res.tier1_passed is False
    assert "stock tips" in res.rejection_reason.lower() or "tipping" in res.audit_notes.lower()

"""REST API routes for Smart Alerts and Web Push notifications.

The alert feed and push subscriptions belong to the signed-in user: every route except the
public VAPID key requires a valid access token and only ever touches that user's rows.
"""

from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from app.api.deps import (
    AlertServiceDep,
    CurrentUserDep,
    ExploreServiceDep,
    MarketServiceDep,
    PortfolioServiceDep,
    RegimeServiceDep,
)
from app.schemas.alerts import (
    AlertSeverity,
    EvaluateAlertsResponse,
    PushSubscriptionRequest,
    SmartAlert,
    SmartAlertsResponse,
    SmartAlertType,
)

router = APIRouter(tags=["Smart Alerts & Notifications"])


@router.get("/alerts", response_model=SmartAlertsResponse)
def list_alerts(
    service: AlertServiceDep,
    user: CurrentUserDep,
    type: Optional[SmartAlertType] = Query(None, description="Filter by Smart Alert type"),
    unread_only: bool = Query(False, description="Filter to only unread notifications"),
):
    """The signed-in user's Smart Alerts."""
    all_alerts = service.get_alerts(user.id)
    filtered = [
        a for a in all_alerts if (type is None or a.type == type) and (not unread_only or not a.read)
    ]
    unread_cnt = sum(1 for a in all_alerts if not a.read)

    return SmartAlertsResponse(
        alerts=filtered,
        total=len(filtered),
        unread_count=unread_cnt,
    )


@router.post("/alerts/evaluate", response_model=EvaluateAlertsResponse)
def evaluate_alerts_micro_batch(
    service: AlertServiceDep,
    user: CurrentUserDep,
    market_service: MarketServiceDep,
    regime_service: RegimeServiceDep,
    portfolio_service: PortfolioServiceDep,
    explore_service: ExploreServiceDep,
):
    """Run the micro-batch evaluation of all 6 quantitative triggers for the signed-in user."""
    new_alerts = service.evaluate_micro_batch(
        user_id=user.id,
        market_service=market_service,
        regime_service=regime_service,
        portfolio_service=portfolio_service,
        explore_service=explore_service,
    )

    return EvaluateAlertsResponse(
        evaluated_at=datetime.now(timezone.utc).isoformat(),
        new_alerts_count=len(new_alerts),
        alerts=new_alerts,
    )


@router.patch("/alerts/{alert_id}/read")
def mark_alert_read(alert_id: str, service: AlertServiceDep, user: CurrentUserDep):
    """Mark one of the user's Smart Alerts as read (404 if it is not theirs)."""
    ok = service.mark_as_read(user.id, alert_id)
    if not ok:
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found")
    return {"status": "ok", "alert_id": alert_id, "read": True}


@router.post("/alerts/mark-all-read")
def mark_all_alerts_read(service: AlertServiceDep, user: CurrentUserDep):
    """Mark all of the user's Smart Alerts as read."""
    updated = service.mark_all_as_read(user.id)
    return {"status": "ok", "updated": updated}


@router.delete("/alerts")
def clear_alerts(service: AlertServiceDep, user: CurrentUserDep):
    """Clear all of the user's Smart Alerts."""
    cleared = service.clear_alerts(user.id)
    return {"status": "ok", "cleared": cleared}


# =====================================================================
# Web Push & Notification Subscription Endpoints
# =====================================================================

@router.get("/notifications/vapid-public-key")
def get_vapid_public_key(service: AlertServiceDep):
    """Retrieve VAPID public key for browser push subscription (public)."""
    return {"public_key": service.vapid_public_key}


@router.post("/notifications/subscribe")
def subscribe_web_push(payload: PushSubscriptionRequest, service: AlertServiceDep, user: CurrentUserDep):
    """Register the signed-in user's Web Push notification subscription."""
    service.register_push_subscription(user.id, payload)
    return {"status": "subscribed", "endpoint": payload.endpoint}


@router.post("/notifications/test-push")
def send_test_push_notification(service: AlertServiceDep, user: CurrentUserDep):
    """Add a test Smart Alert to the signed-in user's feed."""
    test_alert = SmartAlert(
        id=f"test-push-{user.id[:8]}-{int(datetime.now(timezone.utc).timestamp())}",
        type=SmartAlertType.REGIME_TRANSITION,
        severity=AlertSeverity.INFO,
        title="QuantNiti Smart Alerts Active",
        message="Web Push and real-time smart risk guardrails are connected successfully.",
        timestamp=datetime.now(timezone.utc).isoformat(),
        trust_card_context="Proactive signal delivery initialized for regime changes and portfolio drift.",
    )
    service.add_alert(user.id, test_alert)
    return {"status": "dispatched", "dispatched": True, "alert": test_alert}

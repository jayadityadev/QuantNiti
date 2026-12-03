"""Integration tests for Smart Alerts and Web Push API routes (Ticket #20), per user."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.api.app import create_app
from app.db.models import PushSubscriptionRecord
from app.schemas.alerts import AlertSeverity, SmartAlert, SmartAlertType
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService
from app.data.storage import PortfolioRepository
from app.ml.alerts.service import AlertService
from app.ml.simulation.service import PortfolioService


@pytest.fixture
def test_app(tmp_path, session_factory, bind_db):
    cache = ParquetMarketCache(cache_dir=tmp_path / "cache")
    service = MarketDataService(provider=MockDataProvider(), cache=cache)
    app = create_app(
        service=service,
        portfolio_service=PortfolioService(market_service=service, repository=PortfolioRepository(session_factory)),
        alert_service=AlertService(session_factory),
    )
    return bind_db(app)


@pytest.fixture
def client(test_app):
    return TestClient(test_app)


def _alert(alert_id="test-alert-1", **overrides):
    fields = dict(
        id=alert_id,
        type=SmartAlertType.REGIME_TRANSITION,
        severity=AlertSeverity.HIGH,
        title="Test Regime Shift",
        message="Shifted to Bear",
        timestamp="2026-09-03T12:00:00Z",
        read=False,
    )
    fields.update(overrides)
    return SmartAlert(**fields)


def test_get_alerts_empty_and_populated(client, test_app, make_user):
    user_id, headers = make_user()

    resp = client.get("/api/alerts", headers=headers)
    assert resp.status_code == 200
    assert resp.json() == {"alerts": [], "total": 0, "unread_count": 0}

    test_app.state.alert_service.add_alert(user_id, _alert())

    data = client.get("/api/alerts", headers=headers).json()
    assert data["total"] == 1
    assert data["unread_count"] == 1
    assert data["alerts"][0]["id"] == "test-alert-1"


def test_filters_by_type_and_unread(client, test_app, make_user):
    user_id, headers = make_user()
    service = test_app.state.alert_service
    service.add_alert(user_id, _alert("a-regime"))
    service.add_alert(
        user_id,
        _alert("a-rsi", type=SmartAlertType.RSI_EXTREME, symbol="TCS", read=True),
    )

    only_rsi = client.get("/api/alerts?type=RSI_EXTREME", headers=headers).json()
    assert [a["id"] for a in only_rsi["alerts"]] == ["a-rsi"]
    assert only_rsi["unread_count"] == 1  # the unread count is over all of the user's alerts

    unread = client.get("/api/alerts?unread_only=true", headers=headers).json()
    assert [a["id"] for a in unread["alerts"]] == ["a-regime"]


def test_mark_alert_read_and_clear(client, test_app, make_user):
    user_id, headers = make_user()
    test_app.state.alert_service.add_alert(user_id, _alert("test-alert-read", type=SmartAlertType.RSI_EXTREME))

    assert client.patch("/api/alerts/test-alert-read/read", headers=headers).status_code == 200
    assert client.get("/api/alerts", headers=headers).json()["unread_count"] == 0

    resp_del = client.delete("/api/alerts", headers=headers)
    assert resp_del.status_code == 200
    assert resp_del.json()["cleared"] == 1


def test_mark_all_read(client, test_app, make_user):
    user_id, headers = make_user()
    service = test_app.state.alert_service
    service.add_alert(user_id, _alert("one"))
    service.add_alert(user_id, _alert("two", type=SmartAlertType.RSI_EXTREME, symbol="TCS"))

    assert client.post("/api/alerts/mark-all-read", headers=headers).json() == {"status": "ok", "updated": 2}
    assert client.get("/api/alerts", headers=headers).json()["unread_count"] == 0


def test_alerts_are_private_to_their_user(client, test_app, make_user):
    alice, alice_headers = make_user("alice@example.com")
    _, bob_headers = make_user("bob@example.com")
    test_app.state.alert_service.add_alert(alice, _alert("alice-alert"))

    assert client.get("/api/alerts", headers=bob_headers).json()["total"] == 0
    # Bob can neither mark nor clear Alice's alert, and cannot tell it exists.
    assert client.patch("/api/alerts/alice-alert/read", headers=bob_headers).status_code == 404
    assert client.delete("/api/alerts", headers=bob_headers).json()["cleared"] == 0
    assert client.post("/api/alerts/mark-all-read", headers=bob_headers).json()["updated"] == 0

    alice_view = client.get("/api/alerts", headers=alice_headers).json()
    assert alice_view["total"] == 1 and alice_view["unread_count"] == 1


@pytest.mark.parametrize(
    "method,path",
    [
        ("get", "/api/alerts"),
        ("post", "/api/alerts/evaluate"),
        ("patch", "/api/alerts/x/read"),
        ("post", "/api/alerts/mark-all-read"),
        ("delete", "/api/alerts"),
        ("post", "/api/notifications/test-push"),
    ],
)
def test_alert_routes_reject_anonymous_callers(client, method, path):
    assert getattr(client, method)(path).status_code == 401


def test_evaluate_endpoint(client, make_user):
    _, headers = make_user()
    resp = client.post("/api/alerts/evaluate", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "evaluated_at" in data
    assert "new_alerts_count" in data
    assert "alerts" in data


def test_web_push_subscription_and_vapid_key(client, session_factory, make_user):
    user_id, headers = make_user()

    # The VAPID public key is public: the browser needs it before anyone signs in.
    key_resp = client.get("/api/notifications/vapid-public-key")
    assert key_resp.status_code == 200
    assert len(key_resp.json()["public_key"]) > 20

    sub_payload = {
        "endpoint": "https://fcm.googleapis.com/fcm/send/sample-subscription-token",
        "keys": {"p256dh": "BDkJ42kLmN...", "auth": "AbC123XyZ..."},
    }
    assert client.post("/api/notifications/subscribe", json=sub_payload).status_code == 401
    sub_resp = client.post("/api/notifications/subscribe", json=sub_payload, headers=headers)
    assert sub_resp.status_code == 200
    assert sub_resp.json()["status"] == "subscribed"
    # Subscribing again with the same endpoint replaces it rather than adding a second row.
    client.post("/api/notifications/subscribe", json=sub_payload, headers=headers)

    with session_factory() as session:
        rows = session.scalars(select(PushSubscriptionRecord)).all()
        assert [(r.user_id, r.endpoint) for r in rows] == [(user_id, sub_payload["endpoint"])]

    test_push = client.post("/api/notifications/test-push", headers=headers)
    assert test_push.status_code == 200
    assert test_push.json()["dispatched"] is True
    assert client.get("/api/alerts", headers=headers).json()["total"] == 1


def test_push_subscription_endpoint_is_length_bounded(client, make_user):
    _, headers = make_user()
    payload = {"endpoint": "https://x.example/" + "a" * 3000, "keys": {"p256dh": "k", "auth": "a"}}
    assert client.post("/api/notifications/subscribe", json=payload, headers=headers).status_code == 422

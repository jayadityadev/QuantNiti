"""User data is per user: another user's data is invisible, anonymous callers are refused, and
guests keep the public reads. Runs the real app against a private migrated SQLite database."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.api.app import create_app
from app.core.config import settings
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService
from app.data.reviews_repo import ReviewRepository
from app.data.storage import PortfolioRepository
from app.db.models import PortfolioRecord, ReviewRecord
from app.ml.alerts.service import AlertService
from app.ml.reviews.agent import ReviewVerificationAgent
from app.ml.reviews.service import ReviewService
from app.ml.simulation.service import PortfolioService


@pytest.fixture
def app(tmp_path, session_factory, bind_db):
    market = MarketDataService(provider=MockDataProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "cache"))
    portfolio_service = PortfolioService(market_service=market, repository=PortfolioRepository(session_factory))
    review_service = ReviewService(
        repository=ReviewRepository(session_factory),
        agent=ReviewVerificationAgent(portfolio_service=portfolio_service, market_service=market),
    )
    return bind_db(
        create_app(
            service=market,
            portfolio_service=portfolio_service,
            alert_service=AlertService(session_factory),
            review_service=review_service,
        )
    )


@pytest.fixture
def client(app):
    return TestClient(app)


@pytest.fixture
def alice(make_user):
    return make_user("alice@example.com")


@pytest.fixture
def bob(make_user):
    return make_user("bob@example.com")


def _create_portfolio(client, headers, name="Alice Goal"):
    res = client.post(
        "/api/portfolios/activate",
        json={"name": name, "capital": 50000.0, "horizon": "6M", "risk_persona": "Balanced"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    return res.json()["portfolio_id"]


# ---------------------------------------------------------------- portfolios: user A vs user B

def test_user_b_cannot_read_user_a_portfolio(client, alice, bob):
    pid = _create_portfolio(client, alice[1])

    own = client.get(f"/api/portfolios/{pid}", headers=alice[1])
    assert own.status_code == 200 and own.json()["portfolio_id"] == pid

    for path in (
        f"/api/portfolios/{pid}",
        f"/api/portfolio/{pid}/rebalance",
        f"/api/portfolio/{pid}/order-sheet",
    ):
        res = client.get(path, headers=bob[1])
        assert res.status_code == 404, path
        # Indistinguishable from a portfolio that does not exist.
        assert res.json()["detail"] == f"Portfolio with ID '{pid}' was not found."
    assert client.post(f"/api/portfolio/{pid}/rebalance/apply", headers=bob[1]).status_code == 404


def test_user_b_cannot_delete_user_a_portfolio(client, alice, bob, session_factory):
    pid = _create_portfolio(client, alice[1])

    assert client.delete(f"/api/portfolios/{pid}", headers=bob[1]).status_code == 404

    with session_factory() as session:
        assert session.get(PortfolioRecord, pid).owner_id == alice[0]
    assert client.get(f"/api/portfolios/{pid}", headers=alice[1]).status_code == 200

    assert client.delete(f"/api/portfolios/{pid}", headers=alice[1]).status_code == 200
    assert client.get(f"/api/portfolios/{pid}", headers=alice[1]).status_code == 404


def test_listing_shows_only_the_callers_portfolios(client, alice, bob):
    a1 = _create_portfolio(client, alice[1], "A1")
    a2 = _create_portfolio(client, alice[1], "A2")
    b1 = _create_portfolio(client, bob[1], "B1")

    assert {p["portfolio_id"] for p in client.get("/api/portfolios", headers=alice[1]).json()} == {a1, a2}
    assert [p["portfolio_id"] for p in client.get("/api/portfolios", headers=bob[1]).json()] == [b1]


def test_compounding_from_a_portfolio_needs_its_owner(client, alice, bob):
    pid = _create_portfolio(client, alice[1])
    body = {"portfolio_id": pid, "monthly_sip": 1000.0, "tenure_years": 5}

    assert client.post("/api/portfolio/compounding", json=body).status_code == 401
    assert client.post("/api/portfolio/compounding", json=body, headers=bob[1]).status_code == 404
    assert client.post("/api/portfolio/compounding", json=body, headers=alice[1]).status_code == 200
    # Without a portfolio_id it is a public calculator.
    assert client.post("/api/portfolio/compounding", json={"monthly_sip": 1000.0, "tenure_years": 5}).status_code == 200


def test_a_forged_or_expired_token_is_a_401_not_a_guest(client):
    bad = {"Authorization": "Bearer not.a.token"}
    assert client.get("/api/portfolios", headers=bad).status_code == 401


# ---------------------------------------------------------------- anonymous callers

@pytest.mark.parametrize(
    "method,path,body",
    [
        ("get", "/api/portfolios", None),
        ("post", "/api/portfolios/activate", {"name": "x", "capital": 50000.0}),
        ("get", "/api/portfolios/abc", None),
        ("delete", "/api/portfolios/abc", None),
        ("get", "/api/portfolio/abc/rebalance", None),
        ("post", "/api/portfolio/abc/rebalance/apply", None),
        ("get", "/api/portfolio/abc/order-sheet", None),
        ("get", "/api/alerts", None),
        ("post", "/api/alerts/evaluate", None),
        ("delete", "/api/alerts", None),
        ("post", "/api/notifications/subscribe", {"endpoint": "https://e.example/x", "keys": {"p256dh": "k", "auth": "a"}}),
        ("post", "/api/reviews/submit", {"target_id": "balanced_6m", "user_name": "A", "rating": 5, "review_text": "Solid and steady."}),
        ("post", "/api/reviews/verify-preview", {"target_id": "balanced_6m", "user_name": "A", "rating": 5, "review_text": "Solid and steady."}),
        ("put", "/api/auth/me/persona", {"persona": "Balanced"}),
    ],
)
def test_anonymous_access_to_user_data_is_401(client, method, path, body):
    kwargs = {"json": body} if body is not None else {}
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 401, response.text
    assert response.headers["www-authenticate"] == "Bearer"


# ---------------------------------------------------------------- guests keep the public reads

@pytest.mark.parametrize(
    "path",
    [
        "/api/health",
        "/api/auth/me",
        "/api/regime/current",
        "/api/market/quote/RELIANCE",
        "/api/market/universe",
        "/api/explore/stocks",
        "/api/explore/profile/RELIANCE",
        "/api/literacy/all",
        "/api/chat/status",
        "/api/notifications/vapid-public-key",
        "/api/reviews/basket/balanced_6m",
        "/api/backtest/compare?symbol=RELIANCE",
    ],
)
def test_guests_still_get_public_reads(client, path):
    assert client.get(path).status_code == 200, path


def test_guest_me_is_flagged_as_guest(client):
    me = client.get("/api/auth/me").json()
    assert me["is_guest"] is True and me["risk_persona"] is None


# ---------------------------------------------------------------- reviews

def test_review_is_stored_with_its_author_and_listed_publicly(client, alice, session_factory):
    body = {
        "target_type": "basket",
        "target_id": "balanced_6m",
        "user_name": "Alice A.",
        "rating": 5,
        "review_text": "Great portfolio resilience! Gained +13.2% over 6 months with minimal volatility.",
    }
    res = client.post("/api/reviews/submit", json=body, headers=alice[1])
    assert res.status_code == 200 and res.json()["is_approved"] is True

    with session_factory() as session:
        assert session.scalars(select(ReviewRecord.author_id)).all() == [alice[0]]

    listing = client.get("/api/reviews/basket/balanced_6m")  # no token: public
    assert listing.status_code == 200
    assert [r["user_name"] for r in listing.json()["reviews"]] == ["Alice A."]
    assert "author_id" not in listing.text


def test_portfolio_review_is_checked_only_against_the_authors_own_portfolio(client, alice, bob):
    pid = _create_portfolio(client, alice[1])
    body = {
        "target_type": "portfolio",
        "target_id": pid,
        "user_name": "Bob B.",
        "rating": 4,
        "review_text": "Steady performer, returned +5% over 6 months.",
    }
    portfolio_return = client.get(f"/api/portfolios/{pid}", headers=alice[1]).json()["total_pnl_pct"]

    own = client.post("/api/reviews/verify-preview", json={**body, "user_name": "Alice A."}, headers=alice[1]).json()
    other = client.post("/api/reviews/verify-preview", json=body, headers=bob[1]).json()

    assert own["actual_return_pct"] == round(portfolio_return, 2)
    # For Bob the portfolio does not exist: the audit falls back to the platform-level figure and
    # never reads Alice's holdings.
    assert other["actual_return_pct"] == 13.2
    assert other["actual_return_pct"] != own["actual_return_pct"]


# ---------------------------------------------------------------- operator routes

def test_market_sync_and_regime_train_are_closed_to_anonymous_visitors(client, monkeypatch):
    monkeypatch.setattr(settings, "admin_api_key", None)  # switched off
    assert client.post("/api/market/sync", json={"symbols": ["TCS"]}).status_code == 403
    assert client.post("/api/regime/train", json={}).status_code == 403
    assert client.post("/api/market/sync", headers={"X-Admin-Key": "anything"}).status_code == 403

    monkeypatch.setattr(settings, "admin_api_key", "s3cret-admin")
    assert client.post("/api/market/sync", json={"symbols": ["TCS"]}).status_code == 403
    assert client.post("/api/regime/train", json={}, headers={"X-Admin-Key": "wrong"}).status_code == 403
    # A signed-in user is not an administrator.
    assert client.post("/api/market/sync", json={}, headers={"Authorization": "Bearer x"}).status_code == 403

    ok = client.post("/api/market/sync", json={"symbols": ["TCS"]}, headers={"X-Admin-Key": "s3cret-admin"})
    assert ok.status_code == 200

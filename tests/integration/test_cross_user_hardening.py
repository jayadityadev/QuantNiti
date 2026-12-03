"""Adversarial isolation checks beyond test_user_data_isolation: reviews of another user's
portfolio, legacy ownerless rows, the alert evaluator, push subscriptions, and the request's
database connection while repositories open their own."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select, update
from sqlalchemy.pool import QueuePool

from app.api.app import create_app
from app.auth.security import create_access_token, hash_password
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.reviews_repo import ReviewRepository
from app.data.service import MarketDataService
from app.data.storage import PortfolioRepository
from app.db.migrate import upgrade_to_head
from app.db.models import PortfolioRecord, PushSubscriptionRecord, ReviewRecord, User
from app.db.session import create_db_engine, get_db, make_session_factory
from app.ml.alerts.service import AlertService
from app.ml.reviews.agent import ReviewVerificationAgent
from app.ml.reviews.service import ReviewService
from app.ml.simulation.service import PortfolioService


def _build_app(tmp_path, session_factory, bind_db):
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
def client(tmp_path, session_factory, bind_db):
    return TestClient(_build_app(tmp_path, session_factory, bind_db))


@pytest.fixture
def alice(make_user):
    return make_user("alice@example.invalid")


@pytest.fixture
def bob(make_user):
    return make_user("bob@example.invalid")


def _create_portfolio(client, headers, name="Goal"):
    res = client.post(
        "/api/portfolios/activate",
        json={"name": name, "capital": 50000.0, "horizon": "6M", "risk_persona": "Balanced"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    return res.json()["portfolio_id"]


def _portfolio_review(pid, name="Bob B."):
    return {
        "target_type": "portfolio",
        "target_id": pid,
        "user_name": name,
        "rating": 1,
        "review_text": "Steady performer, returned +5% over 6 months.",
    }


# ---------------------------------------------------------------- reviews

def test_a_user_cannot_review_another_users_portfolio(client, alice, bob, session_factory):
    pid = _create_portfolio(client, alice[1])

    assert client.post("/api/reviews/submit", json=_portfolio_review(pid), headers=bob[1]).status_code == 404
    assert client.post("/api/reviews/verify-preview", json=_portfolio_review(pid), headers=bob[1]).status_code == 404
    # A portfolio id that does not exist at all looks the same.
    assert client.post("/api/reviews/submit", json=_portfolio_review("nope"), headers=bob[1]).status_code == 404

    with session_factory() as session:
        assert session.scalars(select(ReviewRecord)).all() == []
    assert client.get(f"/api/reviews/portfolio/{pid}").json()["reviews"] == []

    # The owner can review it.
    own = client.post("/api/reviews/submit", json=_portfolio_review(pid, "Alice A."), headers=alice[1])
    assert own.status_code == 200


def test_reviews_without_an_author_are_not_published(client, alice, session_factory):
    """Rows from before ownership existed (the old seeded demo reviews) stay stored but unlisted."""
    with session_factory() as session:
        session.add(
            ReviewRecord(
                id="seed-rev-1", author_id=None, target_type="basket", target_id="balanced_6m",
                user_name="Seeded Name", rating=5, review_text="Seeded demo review.", status="VERIFIED",
                created_at="2026-08-28T10:15:00Z",
            )
        )
        session.commit()

    listing = client.get("/api/reviews/basket/balanced_6m").json()
    assert listing["reviews"] == []
    assert listing["summary"]["total_reviews"] == 0

    body = {
        "target_type": "basket", "target_id": "balanced_6m", "user_name": "Alice A.", "rating": 4,
        "review_text": "Great portfolio resilience! Gained +13.2% over 6 months with minimal volatility.",
    }
    assert client.post("/api/reviews/submit", json=body, headers=alice[1]).status_code == 200
    listing = client.get("/api/reviews/basket/balanced_6m").json()
    assert [r["user_name"] for r in listing["reviews"]] == ["Alice A."]
    assert listing["summary"]["total_reviews"] == 1
    with session_factory() as session:
        assert session.get(ReviewRecord, "seed-rev-1") is not None  # kept, not deleted


# ---------------------------------------------------------------- portfolios

def test_an_ownerless_legacy_portfolio_is_reachable_by_nobody(client, alice, session_factory):
    with session_factory() as session:
        session.add(PortfolioRecord(id="legacy-1", owner_id=None, name="Legacy", risk_persona="Balanced"))
        session.commit()

    assert client.get("/api/portfolios/legacy-1", headers=alice[1]).status_code == 404
    assert client.delete("/api/portfolios/legacy-1", headers=alice[1]).status_code == 404
    assert client.get("/api/portfolios", headers=alice[1]).json() == []
    with session_factory() as session:
        assert session.get(PortfolioRecord, "legacy-1") is not None


# ---------------------------------------------------------------- alerts and push

def test_the_alert_evaluator_only_sees_the_callers_portfolios(client, alice, bob, session_factory):
    pid = _create_portfolio(client, alice[1])
    with session_factory() as session:  # Alice's portfolio has fallen 30% (Balanced limit: 12%)
        session.execute(update(PortfolioRecord).where(PortfolioRecord.id == pid).values(max_drawdown_pct=-0.30))
        session.commit()

    bob_alerts = client.post("/api/alerts/evaluate", headers=bob[1]).json()["alerts"]
    assert all(a.get("portfolio_id") != pid for a in bob_alerts)
    assert all(a.get("portfolio_id") != pid for a in client.get("/api/alerts", headers=bob[1]).json()["alerts"])

    alice_alerts = client.post("/api/alerts/evaluate", headers=alice[1]).json()["alerts"]
    assert any(a["type"] == "DRAWDOWN_BREACH" and a["portfolio_id"] == pid for a in alice_alerts)


def test_one_push_endpoint_registered_by_two_users_stays_with_each(client, alice, bob, session_factory):
    sub = {"endpoint": "https://push.example.invalid/shared", "keys": {"p256dh": "k", "auth": "a"}}
    assert client.post("/api/notifications/subscribe", json=sub, headers=alice[1]).status_code == 200
    assert client.post("/api/notifications/subscribe", json=sub, headers=bob[1]).status_code == 200
    with session_factory() as session:
        owners = sorted(r.user_id for r in session.scalars(select(PushSubscriptionRecord)))
    assert owners == sorted([alice[0], bob[0]])


# ---------------------------------------------------------------- connection use per request

def test_an_authenticated_request_does_not_hold_a_second_connection(tmp_path):
    """The token lookup must hand its connection back before the repositories take theirs:
    otherwise N concurrent signed-in requests hold N connections and all wait for an (N+1)th."""
    engine = create_db_engine(f"sqlite:///{tmp_path / 'pool.db'}")
    upgrade_to_head(engine)
    engine.dispose()

    # A pool of exactly one connection: a request that needs two at once times out.
    tight = create_engine(
        f"sqlite:///{tmp_path / 'pool.db'}", poolclass=QueuePool, pool_size=1, max_overflow=0,
        pool_timeout=2, connect_args={"check_same_thread": False},
    )
    factory = make_session_factory(tight)
    with factory() as session:
        user = User(email="pool@example.invalid", hashed_password=hash_password("Password123!"), is_active=True)
        session.add(user)
        session.commit()
        headers = {"Authorization": f"Bearer {create_access_token(user.id)}"}

    def override_get_db():
        with factory() as session:
            try:
                yield session
                session.commit()
            except Exception:
                session.rollback()
                raise

    app = _build_app(tmp_path, factory, lambda app: app)
    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app, raise_server_exceptions=False)
    assert client.get("/api/portfolios", headers=headers).status_code == 200
    assert client.get("/api/alerts", headers=headers).status_code == 200
    tight.dispose()

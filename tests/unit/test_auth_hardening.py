"""Sign-in hardening: in-process rate limits, single-use refresh tokens, no account enumeration."""

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.api.app import create_app
from app.auth.ratelimit import RateLimiter
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService


@pytest.fixture
def client(tmp_path, bind_db):
    market = MarketDataService(provider=MockDataProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "c"))
    return TestClient(bind_db(create_app(service=market)))


def _register(client, email, password="Password123!"):
    res = client.post("/api/auth/register", json={"email": email, "password": password})
    assert res.status_code == 201, res.text
    return res.json()


# ---------------------------------------------------------------- the limiter itself

def test_limiter_allows_up_to_the_limit_then_429_with_retry_after():
    limiter = RateLimiter(max_calls=3, window_seconds=60)
    for _ in range(3):
        limiter.check("k")
    with pytest.raises(HTTPException) as exc:
        limiter.check("k")
    assert exc.value.status_code == 429
    assert int(exc.value.headers["Retry-After"]) >= 1
    limiter.check("other-key")  # keys are independent


def test_limiter_window_slides(monkeypatch):
    import app.auth.ratelimit as ratelimit

    now = [1000.0]
    monkeypatch.setattr(ratelimit.time, "monotonic", lambda: now[0])
    limiter = RateLimiter(max_calls=2, window_seconds=10)
    limiter.check("k")
    limiter.check("k")
    with pytest.raises(HTTPException):
        limiter.check("k")
    now[0] += 10.5
    limiter.check("k")  # the old hits aged out


# ---------------------------------------------------------------- the routes

def test_login_is_rate_limited_per_address(client):
    body = {"email": "nobody@example.com", "password": "wrong-password"}
    statuses = [client.post("/api/auth/login", json={**body, "email": f"n{i}@example.com"}).status_code for i in range(12)]
    assert statuses[:10] == [401] * 10
    assert statuses[10:] == [429, 429]
    assert client.post("/api/auth/login", json=body).headers["retry-after"]


def test_login_is_rate_limited_per_account(client):
    _register(client, "target@example.com")
    body = {"email": "target@example.com", "password": "wrong-password"}
    statuses = [client.post("/api/auth/login", json=body).status_code for _ in range(10)]
    assert statuses[:8] == [401] * 8
    assert set(statuses[8:]) == {429}
    # The right password is refused too while the account is locked out.
    assert client.post("/api/auth/login", json={**body, "password": "Password123!"}).status_code == 429


def test_register_is_rate_limited_per_address(client):
    statuses = [
        client.post("/api/auth/register", json={"email": f"user{i}@example.com", "password": "Password123!"}).status_code
        for i in range(7)
    ]
    assert statuses == [201] * 5 + [429] * 2


def test_register_does_not_reveal_whether_an_email_is_taken(client):
    _register(client, "taken@example.com")
    taken = client.post("/api/auth/register", json={"email": "taken@example.com", "password": "Password123!"})
    invalid = client.post("/api/auth/register", json={"email": "taken@example.com", "password": "x"})
    assert taken.status_code == 400
    assert "taken@example.com" not in taken.text
    assert "exist" not in taken.json()["detail"].lower() and "already" not in taken.json()["detail"].lower()
    assert invalid.status_code == 422  # validation errors never depend on the account


def test_unknown_email_and_wrong_password_are_indistinguishable(client):
    _register(client, "real@example.com")
    wrong = client.post("/api/auth/login", json={"email": "real@example.com", "password": "bad-password"})
    unknown = client.post("/api/auth/login", json={"email": "ghost@example.com", "password": "bad-password"})
    assert (wrong.status_code, wrong.json()) == (unknown.status_code, unknown.json())


# ---------------------------------------------------------------- refresh rotation

def test_refresh_token_is_single_use(client):
    first = _register(client, "rotate@example.com")["refresh_token"]

    second = client.post("/api/auth/refresh", json={"refresh_token": first})
    assert second.status_code == 200
    new_refresh = second.json()["refresh_token"]
    assert new_refresh != first

    # Replaying the used token fails; the new one works exactly once.
    assert client.post("/api/auth/refresh", json={"refresh_token": first}).status_code == 401
    assert client.post("/api/auth/refresh", json={"refresh_token": new_refresh}).status_code == 200
    assert client.post("/api/auth/refresh", json={"refresh_token": new_refresh}).status_code == 401


def test_refreshed_access_token_works(client):
    tokens = _register(client, "again@example.com")
    refreshed = client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]}).json()
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {refreshed['access_token']}"}).json()
    assert me["email"] == "again@example.com"


def test_an_access_token_is_not_a_refresh_token(client):
    tokens = _register(client, "mixup@example.com")
    assert client.post("/api/auth/refresh", json={"refresh_token": tokens["access_token"]}).status_code == 401


def test_sessions_on_two_devices_refresh_independently(client):
    _register(client, "twodev@example.com")
    phone = client.post("/api/auth/login", json={"email": "twodev@example.com", "password": "Password123!"}).json()
    laptop = client.post("/api/auth/login", json={"email": "twodev@example.com", "password": "Password123!"}).json()

    assert client.post("/api/auth/refresh", json={"refresh_token": phone["refresh_token"]}).status_code == 200
    assert client.post("/api/auth/refresh", json={"refresh_token": laptop["refresh_token"]}).status_code == 200


# ---------------------------------------------------------------- writes are durable before the answer

def test_tokens_are_only_handed_out_once_their_rows_are_committed(tmp_path, session_factory):
    """FastAPI runs a yield dependency's exit code after the response is sent, so get_db's commit
    can land after the client already has (and uses) its new tokens. The auth routes commit first."""
    from sqlalchemy import select

    from app.db.models import RefreshTokenRecord, User
    from app.db.session import get_db

    def session_without_late_commit():
        with session_factory() as session:
            yield session  # no commit here: anything not committed by the route is lost

    market = MarketDataService(provider=MockDataProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "c"))
    app = create_app(service=market)
    app.dependency_overrides[get_db] = session_without_late_commit
    client = TestClient(app)

    registered = _register(client, "durable@example.invalid")
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {registered['access_token']}"}).json()
    assert me["is_guest"] is False

    login = client.post("/api/auth/login", json={"email": "durable@example.invalid", "password": "Password123!"})
    refreshed = client.post("/api/auth/refresh", json={"refresh_token": login.json()["refresh_token"]})
    assert refreshed.status_code == 200
    assert client.post("/api/auth/refresh", json={"refresh_token": refreshed.json()["refresh_token"]}).status_code == 200
    with session_factory() as session:
        assert session.scalar(select(User).where(User.email == "durable@example.invalid")) is not None
        assert len(session.scalars(select(RefreshTokenRecord)).all()) == 2  # register's and the last one

"""Database models, authentication and profile routes, on a private migrated SQLite database."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.app import app
from app.api.routes.auth import AuthResponse, UserResponse
from app.auth.dependencies import get_current_user, get_optional_user
from app.auth.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.db.models import User
from app.db.session import get_db


@pytest.fixture
def db_session(session_factory):
    with session_factory() as session:
        yield session


@pytest.fixture
def client(session_factory):
    """TestClient with get_db pointed at the test database."""

    def override_get_db():
        with session_factory() as session:
            try:
                yield session
                session.commit()
            except Exception:
                session.rollback()
                raise

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


# ============================================================================
# 2. Database Models & Schema Tests
# ============================================================================

class TestDomainModels:
    def test_user_lifecycle(self, db_session: Session):
        user = User(
            email="investor@example.com",
            hashed_password=hash_password("SuperSecret123!"),
            full_name="Alpha Investor",
        )
        db_session.add(user)
        db_session.commit()

        queried = db_session.execute(select(User).where(User.id == user.id)).scalar_one()
        assert queried.email == "investor@example.com"
        assert queried.is_active is True
        assert queried.risk_persona is None
        assert queried.to_dict()["risk_persona"] is None


# ============================================================================
# 3. Security, Hashing & JWT Tests
# ============================================================================

class TestSecurityAndTokens:
    def test_bcrypt_hashing_and_verification(self):
        password = "SecurePassword@2026"
        hashed = hash_password(password)

        assert hashed != password
        assert hashed.startswith("$2b$")
        assert verify_password(password, hashed) is True
        assert verify_password("WrongPassword!", hashed) is False
        assert verify_password("", hashed) is False

    def test_access_and_refresh_token_lifecycle(self):
        user_id = "test-user-id-42"
        access_tok = create_access_token(user_id, extra_claims={"role": "quant"})
        refresh_tok = create_refresh_token(user_id)

        # Decode access token
        access_payload = decode_token(access_tok)
        assert access_payload["sub"] == user_id
        assert access_payload["token_type"] == "access"
        assert access_payload["role"] == "quant"

        # Decode refresh token
        refresh_payload = decode_token(refresh_tok)
        assert refresh_payload["sub"] == user_id
        assert refresh_payload["token_type"] == "refresh"


# ============================================================================
# 4. Auth Dependencies Tests
# ============================================================================

class TestAuthDependencies:
    def test_get_current_user_valid(self, db_session: Session):
        user = User(
            email="auth_dep@example.com",
            hashed_password=hash_password("Password999"),
            is_active=True,
        )
        db_session.add(user)
        db_session.commit()

        token = create_access_token(user.id)
        current = get_current_user(token=token, db=db_session)
        assert current.id == user.id
        assert current.email == "auth_dep@example.com"

    def test_get_current_user_invalid_or_missing_raises_401(self, db_session: Session):
        with pytest.raises(Exception) as exc:
            get_current_user(token=None, db=db_session)
        assert "401" in str(exc.value)

        with pytest.raises(Exception) as exc2:
            get_current_user(token="malformed.jwt.token", db=db_session)
        assert "401" in str(exc2.value)

    def test_get_optional_user_frictionless_guest(self, db_session: Session):
        # Missing token returns None smoothly
        guest_res = get_optional_user(token=None, db=db_session)
        assert guest_res is None

        # Invalid token returns None smoothly without raising
        invalid_res = get_optional_user(token="bad-token", db=db_session)
        assert invalid_res is None


# ============================================================================
# 5. REST API Route Integration Tests (auth.py)
# ============================================================================

def _register(client, email, password="Password123!", **extra):
    res = client.post("/api/auth/register", json={"email": email, "password": password, **extra})
    assert res.status_code == 201, res.text
    return res.json()


class TestAuthEndpoints:
    def test_register_returns_tokens_and_user_only(self, client: TestClient):
        data = _register(client, "fresh_trader@example.com", full_name="Fresh Trader")
        assert data["token_type"] == "bearer"
        assert AuthResponse.model_fields["user"].annotation is UserResponse
        assert data["user"]["email"] == "fresh_trader@example.com"
        assert data["user"]["full_name"] == "Fresh Trader"
        assert data["user"]["is_active"] is True
        assert data["user"]["is_guest"] is False
        assert data["user"]["risk_persona"] is None
        assert "workspace" not in data

    def test_register_duplicate_email_fails_without_confirming_it_exists(self, client: TestClient):
        _register(client, "duplicate@example.com")
        res = client.post("/api/auth/register", json={"email": "duplicate@example.com", "password": "Password123!"})
        assert res.status_code == 400
        assert "already" not in res.json()["detail"].lower()
        assert "exist" not in res.json()["detail"].lower()

    def test_login_success_and_failure(self, client: TestClient):
        _register(client, "login_test@example.com", "CorrectPassword1")

        login_res = client.post(
            "/api/auth/login", json={"email": "login_test@example.com", "password": "CorrectPassword1"}
        )
        assert login_res.status_code == 200
        token_data = login_res.json()
        assert "access_token" in token_data
        assert token_data["user"]["email"] == "login_test@example.com"
        assert token_data["user"]["full_name"] is None

        bad = client.post("/api/auth/login", json={"email": "login_test@example.com", "password": "WrongPassword!"})
        assert bad.status_code == 401
        ghost = client.post("/api/auth/login", json={"email": "ghost@example.com", "password": "SomePassword"})
        assert ghost.status_code == 401
        assert ghost.json() == bad.json()

    def test_token_refresh(self, client: TestClient):
        tokens = _register(client, "refresher@example.com", "ValidPassword99")

        exchange = client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
        assert exchange.status_code == 200
        assert "access_token" in exchange.json() and "refresh_token" in exchange.json()

        bad = client.post("/api/auth/refresh", json={"refresh_token": "garbage-token"})
        assert bad.status_code == 401

    def test_get_me_authenticated_and_guest(self, client: TestClient):
        guest = client.get("/api/auth/me")
        assert guest.status_code == 200
        assert guest.json()["is_guest"] is True
        assert guest.json()["email"] == "guest@quantniti.local"
        assert "workspaces" not in guest.json()

        tokens = _register(client, "me_user@example.com", "PassMe1234", full_name="Me User")
        auth = client.get("/api/auth/me", headers={"Authorization": f"Bearer {tokens['access_token']}"})
        assert auth.status_code == 200
        assert auth.json()["is_guest"] is False
        assert auth.json()["email"] == "me_user@example.com"
        assert auth.json()["full_name"] == "Me User"

    def test_workspace_routes_are_gone(self, client: TestClient):
        assert client.get("/api/workspace/active").status_code == 404

    @pytest.mark.parametrize("persona", ["Conservative", "Balanced", "Aggressive", "ESG-Conscious"])
    def test_persona_is_saved_per_account_with_the_four_frontend_names(self, client: TestClient, persona):
        tokens = _register(client, f"persona-{persona.lower()}@example.com")
        headers = {"Authorization": f"Bearer {tokens['access_token']}"}

        saved = client.put("/api/auth/me/persona", headers=headers, json={"persona": persona})
        assert saved.status_code == 200
        assert saved.json()["risk_persona"] == persona
        assert client.get("/api/auth/me", headers=headers).json()["risk_persona"] == persona

    def test_persona_rejects_unknown_names_and_guests(self, client: TestClient):
        tokens = _register(client, "persona-bad@example.com")
        headers = {"Authorization": f"Bearer {tokens['access_token']}"}

        assert client.put("/api/auth/me/persona", headers=headers, json={"persona": "Moderate"}).status_code == 422
        assert client.put("/api/auth/me/persona", json={"persona": "Balanced"}).status_code == 401
        bad_token = {"Authorization": "Bearer not.a.valid.token"}
        assert client.put("/api/auth/me/persona", headers=bad_token, json={"persona": "Balanced"}).status_code == 401

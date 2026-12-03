"""DATABASE_URL plumbing: .env loading, URL normalization, DB health routes. No network."""

import os

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

from app.api.routes import health
from app.core.config import Settings, load_env
from app.db.session import normalize_database_url


NEON_URL = (
    "postgresql://user:pw@ep-x-pooler.ap-southeast-1.aws.neon.tech/neondb"
    "?sslmode=require&channel_binding=require"
)


def test_neon_url_uses_psycopg_and_keeps_libpq_parameters():
    normalized = normalize_database_url(NEON_URL)
    assert normalized.startswith("postgresql+psycopg://")
    # psycopg (libpq) understands both, so nothing is rewritten or dropped.
    assert normalized.endswith("?sslmode=require&channel_binding=require")


def test_postgres_scheme_alias_is_accepted():
    assert normalize_database_url("postgres://u:p@h/db").startswith("postgresql+psycopg://")


def test_urls_written_for_the_old_async_drivers_still_work():
    assert normalize_database_url("postgresql+asyncpg://u:p@h/db?ssl=require") == (
        "postgresql+psycopg://u:p@h/db?sslmode=require"
    )
    assert normalize_database_url("sqlite+aiosqlite:///./data/x.db") == "sqlite:///./data/x.db"
    # sslmode itself is left alone.
    assert normalize_database_url("postgresql://u:p@h/db?sslmode=require").endswith("?sslmode=require")


def test_unset_database_url_uses_the_one_sqlite_file():
    from app.core.config import settings

    for unset in (None, "", "   "):
        url = normalize_database_url(unset)
        assert url.startswith("sqlite:///")
        assert url.endswith("/quantniti.db")
        assert str(settings.data_dir.name) in url


def test_load_env_reads_file_without_overriding_environment(tmp_path, monkeypatch):
    env = tmp_path / ".env"
    env.write_text(
        "# comment\nQN_TEST_A=from_file\nexport QN_TEST_B='quoted=value'\nQN_TEST_C=from_file\n",
        encoding="utf-8",
    )
    monkeypatch.delenv("QUANTNITI_DISABLE_DOTENV", raising=False)
    monkeypatch.delenv("QN_TEST_A", raising=False)
    monkeypatch.delenv("QN_TEST_B", raising=False)
    monkeypatch.setenv("QN_TEST_C", "from_shell")

    values = load_env(env)

    assert values["QN_TEST_A"] == "from_file"
    assert values["QN_TEST_B"] == "quoted=value"
    assert values["QN_TEST_C"] == "from_shell"
    assert "QN_TEST_A" not in os.environ


def test_load_env_respects_disable_flag(tmp_path, monkeypatch):
    env = tmp_path / ".env"
    env.write_text("QN_TEST_D=x\n", encoding="utf-8")
    monkeypatch.setenv("QUANTNITI_DISABLE_DOTENV", "1")
    monkeypatch.delenv("QN_TEST_D", raising=False)

    assert "QN_TEST_D" not in load_env(env)


def test_load_env_missing_file_is_noop(tmp_path):
    assert load_env(tmp_path / "absent.env")["PATH"] == os.environ["PATH"]


def test_settings_read_environment_and_prefer_keyword_arguments(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_URL", "")
    monkeypatch.setenv("GEMINI_API_KEY", "key-from-env")
    monkeypatch.setenv("JWT_ACCESS_EXPIRE_MINUTES", "15")
    monkeypatch.setenv("SECRET_KEY", "secret-a")
    monkeypatch.setenv("JWT_SECRET", "secret-b")

    from_env = Settings()
    assert from_env.database_url == ""
    assert from_env.gemini_api_key == "key-from-env"
    assert from_env.jwt_access_expire_minutes == 15
    assert from_env.jwt_secret == "secret-a"  # SECRET_KEY outranks JWT_SECRET

    explicit = Settings(gemini_api_key="explicit", jwt_secret="given", jwt_secret_file=tmp_path / "s")
    assert explicit.gemini_api_key == "explicit"
    assert explicit.jwt_secret == "given"


@pytest.fixture
def health_client(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool)
    monkeypatch.setattr(health.db_session, "engine", engine)
    app = FastAPI()
    app.include_router(health.router, prefix="/api")
    return TestClient(app)


def test_health_reports_backend_without_url(health_client):
    resp = health_client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "healthy"
    assert body["database"] == "sqlite"
    assert "://" not in resp.text


def test_health_db_runs_select_one(health_client):
    resp = health_client.get("/api/health/db")
    assert resp.status_code == 200
    assert resp.json() == {"database": "sqlite", "connected": True}


def test_health_db_reports_failure_without_leaking_url(monkeypatch):
    bad = create_engine("sqlite:////nonexistent-dir/qn-secret.db")
    monkeypatch.setattr(health.db_session, "engine", bad)
    app = FastAPI()
    app.include_router(health.router, prefix="/api")
    resp = TestClient(app).get("/api/health/db")
    body = resp.json()
    assert resp.status_code == 200
    assert body["connected"] is False
    assert "error" in body
    assert "qn-secret" not in resp.text


def test_production_requires_secret_key(tmp_path):
    from app.core.config import Settings

    with pytest.raises(RuntimeError, match="SECRET_KEY is required"):
        Settings(environment="production", jwt_secret="", jwt_secret_file=tmp_path / "s")
    assert not (tmp_path / "s").exists()  # nothing was generated

    ok = Settings(environment="production", jwt_secret="given", jwt_secret_file=tmp_path / "s")
    assert ok.jwt_secret == "given"
    # development still generates a stable secret file
    dev = Settings(environment="development", jwt_secret="", jwt_secret_file=tmp_path / "s")
    assert dev.jwt_secret

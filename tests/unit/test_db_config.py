"""DATABASE_URL plumbing: .env loading, asyncpg URL normalization, DB health routes. No network."""

import os

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine

from app.api.routes import health
from app.core.config import load_env_file
from app.db.session import normalize_database_url


NEON_URL = (
    "postgresql://user:pw@ep-x-pooler.ap-southeast-1.aws.neon.tech/neondb"
    "?sslmode=require&channel_binding=require"
)


def test_neon_url_drops_channel_binding_for_asyncpg():
    normalized = normalize_database_url(NEON_URL)
    assert normalized.startswith("postgresql+asyncpg://")
    assert "channel_binding" not in normalized
    assert "sslmode" not in normalized
    assert normalized.endswith("?ssl=require")


def test_neon_url_keeps_asyncpg_params():
    normalized = normalize_database_url(NEON_URL + "&target_session_attrs=read-write")
    assert "target_session_attrs=read-write" in normalized


def test_load_env_file_sets_missing_keys_without_overriding(tmp_path, monkeypatch):
    env = tmp_path / ".env"
    env.write_text(
        "# comment\nQN_TEST_A=from_file\nexport QN_TEST_B='quoted=value'\nQN_TEST_C=from_file\n",
        encoding="utf-8",
    )
    monkeypatch.delenv("QUANTNITI_DISABLE_DOTENV", raising=False)
    monkeypatch.delenv("QN_TEST_A", raising=False)
    monkeypatch.delenv("QN_TEST_B", raising=False)
    monkeypatch.setenv("QN_TEST_C", "from_shell")

    load_env_file(env)

    assert os.environ["QN_TEST_A"] == "from_file"
    assert os.environ["QN_TEST_B"] == "quoted=value"
    assert os.environ["QN_TEST_C"] == "from_shell"
    monkeypatch.delenv("QN_TEST_A")
    monkeypatch.delenv("QN_TEST_B")


def test_load_env_file_respects_disable_flag(tmp_path, monkeypatch):
    env = tmp_path / ".env"
    env.write_text("QN_TEST_D=x\n", encoding="utf-8")
    monkeypatch.setenv("QUANTNITI_DISABLE_DOTENV", "1")
    monkeypatch.delenv("QN_TEST_D", raising=False)

    load_env_file(env)

    assert "QN_TEST_D" not in os.environ


def test_load_env_file_missing_file_is_noop(tmp_path):
    load_env_file(tmp_path / "absent.env")


@pytest.fixture
def health_client(monkeypatch):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    monkeypatch.setattr(health.db_session, "engine", engine)
    app = FastAPI()
    app.include_router(health.router, prefix="/api")
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


@pytest.mark.asyncio
async def test_health_reports_backend_without_url(health_client):
    async with health_client as client:
        resp = await client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "healthy"
    assert body["database"] == "sqlite"
    assert "://" not in resp.text


@pytest.mark.asyncio
async def test_health_db_runs_select_one(health_client):
    async with health_client as client:
        resp = await client.get("/api/health/db")
    assert resp.status_code == 200
    assert resp.json() == {"database": "sqlite", "connected": True}


@pytest.mark.asyncio
async def test_health_db_reports_failure_without_leaking_url(monkeypatch):
    bad = create_async_engine("sqlite+aiosqlite:////nonexistent-dir/qn-secret.db")
    monkeypatch.setattr(health.db_session, "engine", bad)
    app = FastAPI()
    app.include_router(health.router, prefix="/api")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/health/db")
    body = resp.json()
    assert resp.status_code == 200
    assert body["connected"] is False
    assert "error" in body
    assert "qn-secret" not in resp.text

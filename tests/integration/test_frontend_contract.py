"""Freeze the API operations the frontend calls.

The snapshot holds, per operation, its parameters, request body schema and response
schemas (with every referenced component schema inlined by name). A restructure that
renames a field or changes a status code fails here. After an intended contract change,
regenerate with:  UPDATE_CONTRACT_SNAPSHOT=1 pytest tests/integration/test_frontend_contract.py
"""

import json
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.api.app import create_app
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService

SNAPSHOT = Path(__file__).parent / "snapshots" / "frontend_contract.json"

# (method, path relative to the API prefix) for every call site under src/frontend.
FRONTEND_OPERATIONS = [
    ("post", "/auth/login"),
    ("post", "/auth/register"),
    ("get", "/auth/me"),
    ("post", "/auth/refresh"),
    ("put", "/auth/me/persona"),
    ("get", "/regime/current"),
    ("get", "/market/quote/{symbol}"),
    ("get", "/explore/stocks"),
    ("get", "/explore/profile/{symbol}"),
    ("post", "/grow/recommend"),
    ("post", "/portfolios/activate"),
    ("get", "/portfolios"),
    ("post", "/portfolio/compounding"),
    ("post", "/backtest/run"),
    ("get", "/backtest/shootout"),
    ("get", "/backtest/compare"),
    ("get", "/chat/status"),
    ("post", "/chat"),
    ("get", "/literacy/all"),
    ("get", "/alerts"),
    ("get", "/notifications/vapid-public-key"),
    ("post", "/notifications/subscribe"),
    ("post", "/reviews/submit"),
    ("get", "/reviews/{target_type}/{target_id}"),
    ("get", "/stream/ticks"),
]
PREFIXES = ("/api", "/api/v1")


@pytest.fixture(scope="module")
def app(tmp_path_factory):
    cache = ParquetMarketCache(cache_dir=tmp_path_factory.mktemp("cache"))
    service = MarketDataService(provider=MockDataProvider(), cache=cache)
    return create_app(service=service)


def _refs(node, found):
    if isinstance(node, dict):
        ref = node.get("$ref")
        if ref:
            found.add(ref.rsplit("/", 1)[-1])
        for value in node.values():
            _refs(value, found)
    elif isinstance(node, list):
        for value in node:
            _refs(value, found)


def _build_snapshot(openapi):
    components = openapi["components"]["schemas"]
    operations = {}
    needed = set()
    for method, path in FRONTEND_OPERATIONS:
        op = openapi["paths"]["/api/v1" + path][method]
        entry = {
            "parameters": op.get("parameters", []),
            "requestBody": op.get("requestBody"),
            "responses": op["responses"],
        }
        _refs(entry, needed)
        operations[f"{method.upper()} {path}"] = entry
    closure = set()
    pending = list(needed)
    while pending:
        name = pending.pop()
        if name in closure:
            continue
        closure.add(name)
        more = set()
        _refs(components[name], more)
        pending.extend(more - closure)
    return {"operations": operations, "schemas": {n: components[n] for n in sorted(closure)}}


def test_frontend_operations_match_snapshot(app):
    current = json.loads(json.dumps(_build_snapshot(app.openapi()), sort_keys=True))
    if os.getenv("UPDATE_CONTRACT_SNAPSHOT") == "1":
        SNAPSHOT.parent.mkdir(exist_ok=True)
        SNAPSHOT.write_text(json.dumps(current, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    assert current == json.loads(SNAPSHOT.read_text(encoding="utf-8"))


def test_frontend_operations_exist_on_both_prefixes(app):
    paths = app.openapi()["paths"]
    for prefix in PREFIXES:
        for method, path in FRONTEND_OPERATIONS:
            assert method in paths[prefix + path], f"{method.upper()} {prefix}{path}"


def test_stocks_explore_alias_is_routed(app):
    client = TestClient(app)
    for prefix in PREFIXES:
        response = client.get(prefix + "/stocks/explore")
        assert response.status_code == 200
        assert isinstance(response.json(), list)


# Runtime responses, which the OpenAPI snapshot does not freeze: status and top-level keys of
# the cheap GETs the frontend makes, and the error statuses and bodies it can receive.
RUNTIME_GETS = {
    "/auth/me": {"created_at", "email", "full_name", "id", "is_active", "is_guest", "risk_persona"},
    "/regime/current": {
        "as_of_date", "confidence", "description", "markov_analysis", "metrics",
        "probabilities", "recommended_strategy", "regime", "regime_id",
    },
    "/market/quote/RELIANCE": {
        "current_price", "day_change", "day_change_pct", "day_high", "day_low", "is_synthetic",
        "name", "previous_close", "provenance", "sector", "symbol", "timestamp", "volume",
        "week_52_high", "week_52_low",
    },
    "/explore/profile/RELIANCE": {
        "as_of_date", "benchmark_comparison", "current_price", "day_change", "day_change_pct",
        "day_high", "day_low", "esg", "factors", "forecast", "name", "peers", "sector",
        "suitability", "symbol", "volume", "week_52_high", "week_52_low",
    },
    "/chat/status": {"available", "message", "model"},
    "/literacy/all": {"cards", "categories", "total"},
    "/notifications/vapid-public-key": {"public_key"},
    "/reviews/basket/balanced_6m": {"reviews", "summary", "target_id", "target_type"},
}
# Reads that need a signed-in user (401 for guests): status and top-level keys with a valid token.
AUTHED_GETS = {
    "/alerts": {"alerts", "total", "unread_count"},
}
# Every user-data operation: (method, path relative to the prefix) -> a guest gets 401.
GUEST_REFUSED = [
    ("get", "/portfolios"),
    ("post", "/portfolios/activate"),
    ("get", "/portfolios/p1"),
    ("delete", "/portfolios/p1"),
    ("get", "/alerts"),
    ("post", "/notifications/subscribe"),
    ("post", "/reviews/submit"),
    ("put", "/auth/me/persona"),
]
EXPLORE_ITEM_KEYS = {
    "asset_class", "current_price", "day_change", "day_change_pct", "esg_badge", "esg_composite",
    "growth_6m_base_pct", "growth_6m_optimistic_pct", "growth_6m_pessimistic_pct", "name",
    "regime_badge", "regime_suitability_score", "sector", "symbol", "volume",
}


def test_frontend_gets_answer_with_expected_keys(app):
    client = TestClient(app)
    for path, keys in RUNTIME_GETS.items():
        response = client.get("/api" + path)
        assert response.status_code == 200, path
        assert set(response.json()) == keys, path
    stocks = client.get("/api/explore/stocks")
    assert stocks.status_code == 200
    assert set(stocks.json()[0]) == EXPLORE_ITEM_KEYS

    tokens = client.post("/api/auth/register", json={"email": "contract@example.com", "password": "Password123!"}).json()
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    for path, keys in AUTHED_GETS.items():
        response = client.get("/api" + path, headers=headers)
        assert response.status_code == 200, path
        assert set(response.json()) == keys, path
    portfolios = client.get("/api/portfolios", headers=headers)
    assert portfolios.status_code == 200 and portfolios.json() == []


def test_user_data_operations_refuse_guests(app):
    client = TestClient(app)
    for method, path in GUEST_REFUSED:
        kwargs = {} if method in ("get", "delete") else {"json": {}}
        response = getattr(client, method)("/api" + path, **kwargs)
        assert response.status_code == 401, f"{method.upper()} {path}"


def test_frontend_error_statuses_and_bodies(app):
    client = TestClient(app, raise_server_exceptions=False)

    tokens = client.post("/api/auth/register", json={"email": "errors@example.com", "password": "Password123!"}).json()
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    missing = client.post("/api/portfolio/compounding", json={"portfolio_id": "nope"}, headers=headers)
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Portfolio with ID 'nope' was not found."}

    bad_symbol = client.post("/api/backtest/run", json={"symbol": "ZZZZ", "strategy": "BUY_AND_HOLD"})
    assert bad_symbol.status_code == 400
    assert bad_symbol.json() == {
        "detail": "Symbol 'ZZZZ' is not recognized in NIFTY 50 universe or benchmark indices."
    }

    invalid = client.post("/api/grow/recommend", json={"capital": 5, "horizon": "6M", "risk_persona": "Balanced"})
    assert invalid.status_code == 422
    assert invalid.json()["detail"][0]["loc"] == ["body", "capital"]

    assert client.get("/api/explore/profile/ZZZZ").status_code == 404

    # An unexpected failure answers the generic body, not the exception text.
    crashed = client.get("/api/regime/history?start_date=notadate")
    assert crashed.status_code == 500
    assert crashed.json() == {
        "error": "Internal Server Error",
        "detail": "An internal server error occurred. Please try again later.",
    }

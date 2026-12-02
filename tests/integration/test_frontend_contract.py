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

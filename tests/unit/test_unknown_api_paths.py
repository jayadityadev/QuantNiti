"""An unknown path under /api is a JSON 404 whether or not a frontend build is being served."""

import pytest
from fastapi.testclient import TestClient

from app.api.app import create_app
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService


def _client(tmp_path, with_build: bool) -> TestClient:
    static_dir = tmp_path / "static"
    static_dir.mkdir()
    if with_build:
        (static_dir / "dist").mkdir()
        (static_dir / "dist" / "index.html").write_text("<!doctype html><title>QuantNiti</title>")
    market = MarketDataService(provider=MockDataProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "cache"))
    return TestClient(create_app(service=market, static_dir=static_dir))


@pytest.mark.parametrize("with_build", [True, False], ids=["with build", "without build"])
@pytest.mark.parametrize("path", ["/api/definitely-not-a-route", "/api/workspace/active", "/api", "/api/v1/regime/current"])
def test_unknown_api_path_is_a_json_404(tmp_path, with_build, path):
    response = _client(tmp_path, with_build).get(path)
    assert response.status_code == 404
    assert response.headers["content-type"].startswith("application/json")
    assert response.json() == {"detail": "Not Found"}


def test_app_routes_still_get_the_spa_when_a_build_exists(tmp_path):
    client = _client(tmp_path, with_build=True)
    for path in ["/portfolio", "/grow/results", "/apiary"]:
        response = client.get(path)
        assert response.status_code == 200
        assert "<title>QuantNiti</title>" in response.text

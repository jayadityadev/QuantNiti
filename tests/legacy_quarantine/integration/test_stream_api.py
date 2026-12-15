"""Quarantined integration tests for /api/stream/ticks (unauthenticated 200 expectations — P1-5)."""

import json
import pytest
from httpx import ASGITransport, AsyncClient

from app.api.app import create_app
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService
from app.data.streaming import MarketTickStream


@pytest.fixture
def app_instance(tmp_path):
    service = MarketDataService(provider=MockDataProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "cache"))
    app = create_app(service=service)
    app.state.tick_stream = MarketTickStream(market_service=service, is_market_open=lambda: True)
    return app


@pytest.mark.asyncio
async def test_stream_ticks_endpoint_headers_and_event(app_instance):
    transport = ASGITransport(app=app_instance)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/stream/ticks?interval=5&max_ticks=2")
        assert response.status_code == 200
        assert "text/event-stream" in response.headers.get("content-type", "")

        text = response.text
        assert "event: tick\n" in text
        for line in text.split("\n"):
            if line.startswith("data: "):
                payload = json.loads(line[6:])
                for key in ("symbol", "price", "change", "volume", "timestamp", "is_synthetic", "provenance"):
                    assert key in payload
                break


@pytest.mark.asyncio
async def test_stream_ticks_symbol_filter(app_instance):
    transport = ASGITransport(app=app_instance)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/stream/ticks?symbols=TCS,INFY&interval=5&max_ticks=2")
        assert response.status_code == 200

        received = {
            json.loads(line[6:])["symbol"] for line in response.text.split("\n") if line.startswith("data: ")
        }
        assert received == {"TCS", "INFY"}

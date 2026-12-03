"""Integration tests for the Server-Sent Events /api/stream/ticks endpoint (Ticket #20)."""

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
    # Pin "market open" so the test does not depend on the clock.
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


@pytest.mark.asyncio
async def test_stream_parameters_are_bounded(app_instance):
    transport = ASGITransport(app=app_instance)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Polling faster than every 5 s, or watching many symbols, is refused.
        assert (await client.get("/api/stream/ticks?interval=0.01&max_ticks=1")).status_code == 422
        too_many = ",".join(f"SYM{i}" for i in range(21))
        assert (await client.get(f"/api/stream/ticks?symbols={too_many}&max_ticks=1")).status_code == 400


def test_stream_is_built_at_startup_without_fetching_quotes(tmp_path):
    class CountingProvider(MockDataProvider):
        quote_calls = 0

        def fetch_quote(self, symbol):
            CountingProvider.quote_calls += 1
            return super().fetch_quote(symbol)

    service = MarketDataService(provider=CountingProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "cache"))
    app = create_app(service=service)

    assert isinstance(app.state.tick_stream, MarketTickStream)
    assert app.state.tick_stream.market_service is service
    assert CountingProvider.quote_calls == 0

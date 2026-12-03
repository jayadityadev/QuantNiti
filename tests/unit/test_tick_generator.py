"""MarketTickStream: real quotes during market hours, silence otherwise, never a simulated tick."""

import asyncio
import json
from datetime import datetime

import pytest

from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService
from app.data.streaming import MarketTickStream, is_indian_market_open, IST


class _QuoteProvider(MockDataProvider):
    """A provider whose quote the test controls (stands in for Yahoo Finance)."""

    def __init__(self):
        super().__init__()
        self.price = 1000.0
        self.volume = 5000.0
        self.provenance = "yahoo_finance_live"
        self.is_synthetic = False
        self.fail = False
        self.quote_calls = 0

    def fetch_quote(self, symbol):
        self.quote_calls += 1
        if self.fail:
            raise RuntimeError("offline")
        quote = super().fetch_quote(symbol)
        quote.update(
            current_price=self.price,
            volume=self.volume,
            provenance=self.provenance,
            is_synthetic=self.is_synthetic,
        )
        return quote


@pytest.fixture
def provider():
    return _QuoteProvider()


@pytest.fixture
def market_service(tmp_path, provider):
    return MarketDataService(provider=provider, cache=ParquetMarketCache(cache_dir=tmp_path / "cache"))


async def _collect(stream, symbols, seconds, **kwargs):
    """The SSE events the stream yields within `seconds`."""
    events = []

    async def run():
        async for chunk in stream.stream_ticks(symbols=symbols, **kwargs):
            events.append(chunk)

    try:
        await asyncio.wait_for(run(), timeout=seconds)
    except asyncio.TimeoutError:
        pass
    return events


def _parse(chunk):
    lines = chunk.strip().split("\n")
    return lines[0].removeprefix("event: "), json.loads(lines[1].removeprefix("data: "))


def test_building_the_stream_fetches_nothing(market_service, provider):
    MarketTickStream(market_service=market_service)
    assert provider.quote_calls == 0


def test_fetch_tick_carries_the_real_quote(market_service):
    stream = MarketTickStream(market_service=market_service)
    tick = stream.fetch_tick("RELIANCE")
    assert tick.symbol == "RELIANCE"
    assert tick.price == 1000.0
    assert tick.provenance == "yahoo_finance_live"
    assert tick.is_synthetic is False


def test_fetch_tick_is_none_when_the_provider_fails_and_nothing_real_is_cached(market_service, provider, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "environment", "development")  # no synthetic stand-in outside tests
    provider.fail = True
    assert MarketTickStream(market_service=market_service).fetch_tick("RELIANCE") is None


def test_fetch_tick_skips_a_quote_served_from_the_stale_cache(market_service, provider):
    provider.provenance = "stale_cache"
    assert MarketTickStream(market_service=market_service).fetch_tick("TCS") is None


def test_format_sse_event():
    assert MarketTickStream.format_sse_event("tick", {"a": 1}) == 'event: tick\ndata: {"a": 1}\n\n'
    assert MarketTickStream.format_sse_event("ping", "raw") == "event: ping\ndata: raw\n\n"


@pytest.mark.asyncio
async def test_market_open_streams_a_tick_per_symbol_then_only_changes(market_service, provider):
    stream = MarketTickStream(market_service=market_service, is_market_open=lambda: True)

    events = await _collect(stream, ["RELIANCE", "TCS"], 0.5, interval_seconds=0.05, ping_interval_seconds=60)
    ticks = [_parse(c) for c in events if c.startswith("event: tick")]
    # One tick each, even though the stream polled many times: the quote did not change.
    assert sorted(t["symbol"] for _, t in ticks) == ["RELIANCE", "TCS"]
    assert all(t["price"] == 1000.0 and t["is_synthetic"] is False for _, t in ticks)

    provider.price = 1010.0
    market_service._quote_cache.clear()  # the service keeps quotes 60 s; let the next poll see the new one
    more = await _collect(stream, ["RELIANCE"], 0.5, interval_seconds=0.05, ping_interval_seconds=60)
    assert [_parse(c)[1]["price"] for c in more if c.startswith("event: tick")] == [1010.0]


@pytest.mark.asyncio
async def test_market_closed_is_silent_apart_from_pings_and_never_calls_the_provider(market_service, provider):
    stream = MarketTickStream(market_service=market_service, is_market_open=lambda: False)

    events = await _collect(stream, ["RELIANCE", "TCS"], 0.5, interval_seconds=0.05, ping_interval_seconds=0.1)

    assert events, "keep-alive pings are still sent"
    assert all(c.startswith("event: ping") for c in events)
    assert provider.quote_calls == 0


@pytest.mark.asyncio
async def test_max_ticks_closes_the_stream(market_service):
    stream = MarketTickStream(market_service=market_service, is_market_open=lambda: True)
    events = await _collect(stream, ["RELIANCE", "TCS", "INFY"], 5, interval_seconds=0.05, max_ticks=2)
    assert len([c for c in events if c.startswith("event: tick")]) == 2


@pytest.mark.asyncio
async def test_provider_outage_in_market_hours_sends_no_tick(market_service, provider, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "environment", "development")
    provider.fail = True
    stream = MarketTickStream(market_service=market_service, is_market_open=lambda: True)

    events = await _collect(stream, ["RELIANCE"], 0.4, interval_seconds=0.05, ping_interval_seconds=60)

    assert events == []  # no invented price either


@pytest.mark.asyncio
async def test_slow_quote_fetches_do_not_hold_back_the_keep_alive_ping(market_service, monkeypatch):
    """Yahoo answering slowly for every symbol must not leave the connection silent past the ping interval."""
    import time

    stream = MarketTickStream(market_service=market_service, is_market_open=lambda: True)

    def slow_fetch(symbol):
        time.sleep(0.1)
        return None

    monkeypatch.setattr(stream, "fetch_tick", slow_fetch)
    symbols = ["RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "SBIN", "ITC", "LT"]  # 0.8 s per poll
    events = await _collect(stream, symbols, 0.6, interval_seconds=5, ping_interval_seconds=0.15)
    assert len([c for c in events if c.startswith("event: ping")]) >= 2


@pytest.mark.parametrize(
    "when,expected",
    [
        (datetime(2026, 12, 3, 10, 0, tzinfo=IST), True),    # Thursday morning
        (datetime(2026, 12, 3, 9, 14, tzinfo=IST), False),   # before the open
        (datetime(2026, 12, 3, 15, 31, tzinfo=IST), False),  # after the close
        (datetime(2026, 12, 5, 11, 0, tzinfo=IST), False),   # Saturday
    ],
)
def test_market_hours(when, expected):
    assert is_indian_market_open(when) is expected

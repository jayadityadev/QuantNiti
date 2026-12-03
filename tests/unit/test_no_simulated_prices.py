"""Synthetic prices exist only when ENVIRONMENT=test. In development and production a failed real
fetch yields the last real cached data, marked stale, or a clear error."""

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.api.app import create_app
from app.core.config import settings
from app.data.cache import ParquetMarketCache
from app.data.provider import MarketDataProvider
from app.data.service import MarketDataService, MarketDataUnavailableError


class FailingProvider(MarketDataProvider):
    """Yahoo Finance being down."""

    def fetch_history(self, symbol, start_date=None, end_date=None, interval="1d"):
        raise RuntimeError("offline")

    def fetch_quote(self, symbol):
        raise RuntimeError("offline")


class EmptyProvider(FailingProvider):
    def fetch_history(self, symbol, start_date=None, end_date=None, interval="1d"):
        return pd.DataFrame()


def _real_history(days=10):
    dates = pd.bdate_range("2024-01-01", periods=days)
    close = np.linspace(100, 109, days)
    return pd.DataFrame(
        {"open": close, "high": close + 1, "low": close - 1, "close": close, "adj_close": close,
         "volume": np.full(days, 1000.0)},
        index=dates,
    )


@pytest.fixture(params=["development", "production"])
def real_environment(request, monkeypatch):
    monkeypatch.setattr(settings, "environment", request.param)
    return request.param


@pytest.fixture
def cache(tmp_path):
    return ParquetMarketCache(cache_dir=tmp_path / "cache", default_ttl_seconds=0)


def test_failed_fetch_without_a_cache_is_unavailable_not_random(real_environment, cache):
    service = MarketDataService(provider=FailingProvider(), cache=cache)

    history = service.get_history("RELIANCE")
    assert history.empty
    assert history.attrs["provenance"] == "unavailable"

    with pytest.raises(MarketDataUnavailableError):
        service.get_latest_quote("RELIANCE")


def test_empty_fetch_without_a_cache_is_unavailable_too(real_environment, cache):
    assert MarketDataService(provider=EmptyProvider(), cache=cache).get_history("TCS").empty


def test_failed_fetch_serves_the_last_real_cache_marked_stale(real_environment, cache):
    cache.save_history("RELIANCE", _real_history())
    service = MarketDataService(provider=FailingProvider(), cache=cache)

    history = service.get_history("RELIANCE")
    assert not history.empty
    assert history.attrs["is_synthetic"] is False
    assert history.attrs["provenance"] == "stale_cache"

    quote = service.get_latest_quote("RELIANCE")
    assert quote.is_synthetic is False
    assert quote.provenance == "stale_cache"
    assert quote.current_price == 109.0


def test_aligned_dataset_never_contains_synthetic_columns(real_environment, cache):
    cache.save_history("^NSEI", _real_history())
    # RELIANCE has no real data at all: it must be absent, not filled with a random walk.
    aligned = MarketDataService(provider=FailingProvider(), cache=cache).get_aligned_dataset(["RELIANCE"])
    assert "RELIANCE" not in aligned.columns


def test_api_answers_503_when_a_quote_is_unavailable(real_environment, cache):
    app = create_app(service=MarketDataService(provider=FailingProvider(), cache=cache))
    response = TestClient(app, raise_server_exceptions=False).get("/api/market/quote/RELIANCE")
    assert response.status_code == 503
    assert "unavailable" in response.json()["detail"].lower()
    assert "offline" not in response.text


def test_history_route_is_404_when_nothing_real_exists(real_environment, cache):
    app = create_app(service=MarketDataService(provider=FailingProvider(), cache=cache))
    assert TestClient(app).get("/api/market/history?symbol=RELIANCE").status_code == 404


def test_synthetic_fallback_still_exists_in_the_test_environment(cache):
    assert settings.environment == "test"
    service = MarketDataService(provider=FailingProvider(), cache=cache)
    history = service.get_history("RELIANCE")
    assert not history.empty
    assert history.attrs["is_synthetic"] is True


def test_outside_tests_the_default_provider_is_the_real_one(real_environment, cache):
    """The only synthetic provider is the test one: the app's default service never builds it."""
    from app.data.provider import MockDataProvider, YahooFinanceProvider

    provider = MarketDataService(cache=cache).provider
    assert isinstance(provider, YahooFinanceProvider) and not isinstance(provider, MockDataProvider)

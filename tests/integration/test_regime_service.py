import pytest
from app.schemas.regime import (
    CurrentRegimeResponse,
    MarketRegimeType,
    RegimeHistoryResponse,
    RegimeTrainResponse,
)
from app.data.cache import ParquetMarketCache
from app.data.provider import MockDataProvider
from app.data.service import MarketDataService
from app.ml.regime.service import RegimeService


@pytest.fixture
def regime_service(tmp_path):
    cache = ParquetMarketCache(cache_dir=tmp_path / "cache")
    provider = MockDataProvider()
    market_service = MarketDataService(provider=provider, cache=cache)
    return RegimeService(market_service=market_service)


def test_get_current_regime(regime_service):
    current = regime_service.get_current_regime()
    assert isinstance(current, CurrentRegimeResponse)
    assert current.regime in [
        MarketRegimeType.LOW_VOLATILITY_BULL,
        MarketRegimeType.HIGH_VOLATILITY_BEAR,
        MarketRegimeType.SIDEWAYS_CONSOLIDATION,
    ]
    assert current.regime_id in [0, 1, 2]
    # Probabilities sum to 1.0
    total_prob = current.probabilities.bull + current.probabilities.bear + current.probabilities.sideways
    assert pytest.approx(total_prob, 1e-4) == 1.0
    assert len(current.description) > 0
    assert len(current.recommended_strategy) > 0
    assert "realized_vol_20d" in current.metrics
    assert "log_return_20d" in current.metrics


def test_get_regime_history(regime_service):
    history = regime_service.get_regime_history(start_date="2024-01-01", end_date="2024-06-01")
    assert isinstance(history, RegimeHistoryResponse)
    assert history.count > 0
    assert len(history.data) == history.count
    # Verify distribution sums to ~100% (or 1.0)
    dist_sum = sum(history.regime_distribution.values())
    assert pytest.approx(dist_sum, 1e-3) == 1.0
    # Check item schema
    item = history.data[0]
    assert item.close_price > 0
    assert item.realized_volatility > 0


def test_train_model(regime_service):
    train_res = regime_service.train_model(start_date="2023-01-01", end_date="2024-01-01")
    assert isinstance(train_res, RegimeTrainResponse)
    assert train_res.samples_trained > 50
    assert train_res.converged is True


def test_concurrent_first_requests_agree_with_a_single_fit(tmp_path):
    """FastAPI runs handlers in a threadpool, so the first requests after startup reach the unfitted
    classifier together. Each must see one fitted model and its own cluster-to-regime mapping: the
    labels must match a fit done alone (they once came back as Sideways 91% for a Bull 91% market)."""
    import threading

    market_service = MarketDataService(provider=MockDataProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "c"))
    reference = RegimeService(market_service=market_service).get_current_regime()
    expected = (reference.regime, reference.probabilities)

    for _ in range(6):
        service = RegimeService(market_service=market_service)
        threads_n = 8
        barrier = threading.Barrier(threads_n)
        results, errors = [], []

        def first_request():
            barrier.wait()
            try:
                current = service.get_current_regime()
                results.append((current.regime, current.probabilities))
            except Exception as exc:  # a half-built model can also raise
                errors.append(exc)

        threads = [threading.Thread(target=first_request) for _ in range(threads_n)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        assert errors == []
        assert results == [expected] * threads_n
        # and the model left behind gives the same answer
        later = service.get_current_regime()
        assert (later.regime, later.probabilities) == expected


def test_readers_during_a_retrain_see_a_whole_model(tmp_path):
    """/regime/train refits the shared classifier while readers may be predicting; a reader sees the
    old fit or the new one, never a scaler, GMM or mapping from different fits."""
    import threading

    market_service = MarketDataService(provider=MockDataProvider(), cache=ParquetMarketCache(cache_dir=tmp_path / "c"))
    service = RegimeService(market_service=market_service)
    expected = service.get_current_regime().regime

    stop = threading.Event()
    seen, errors = [], []

    def reader():
        while not stop.is_set():
            try:
                seen.append(service.get_current_regime().regime)
            except Exception as exc:
                errors.append(exc)

    readers = [threading.Thread(target=reader) for _ in range(4)]
    for t in readers:
        t.start()
    for _ in range(4):
        service.train_model()
    stop.set()
    for t in readers:
        t.join()

    assert errors == []
    assert seen and set(seen) == {expected}

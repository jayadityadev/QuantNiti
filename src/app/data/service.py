"""Market Data Service layer coordinating Providers, Cleaner, and Local Cache."""

import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import pandas as pd

from app.core.config import settings
from app.schemas.market import StockQuote, UniverseStock, SyncResult
from app.data.cache import ParquetMarketCache
from app.data.cleaner import align_to_trading_calendar, calculate_returns
from app.data.provider import MarketDataProvider, MockDataProvider, YahooFinanceProvider
from app.universe import (
    get_universe_metadata,
    get_universe_symbols,
    normalize_symbol,
    _SYMBOL_MAP,
)


class MarketDataUnavailableError(RuntimeError):
    """A real quote or history could not be fetched and no real cached copy exists."""


class MarketDataService:
    """Core public service boundary for NIFTY 50 universe market data.

    Prices are real or absent. When the provider fails the service serves the last real cached
    data, marked provenance="stale_cache", or reports the data as unavailable. Synthetic
    random-walk data is produced only when ENVIRONMENT=test.
    """

    def __init__(
        self,
        provider: Optional[MarketDataProvider] = None,
        cache: Optional[ParquetMarketCache] = None,
        auto_cache: bool = True,
    ):
        if provider is None:
            if settings.environment == "test":
                provider = MockDataProvider()
            else:
                provider = YahooFinanceProvider()
        self.provider = provider
        self.cache = cache or ParquetMarketCache()
        self.auto_cache = auto_cache
        self._quote_cache: Dict[str, tuple] = {}

    def get_universe(
        self,
        include_benchmarks: bool = True,
        include_expanded: bool = True,
    ) -> List[UniverseStock]:
        """Return list of all universe members and benchmark indices as Pydantic models."""
        raw_meta = get_universe_metadata(include_benchmarks=include_benchmarks, include_expanded=include_expanded)
        return [
            UniverseStock(
                symbol=item["symbol"],
                name=item["name"],
                sector=item["sector"],
                is_benchmark=item.get("is_benchmark", False),
                asset_class=item.get("asset_class").value if hasattr(item.get("asset_class"), "value") else str(item.get("asset_class", "EQUITY")),
                esg_composite=item.get("esg_composite"),
                esg_environment=item.get("esg_environment"),
                esg_social=item.get("esg_social"),
                esg_governance=item.get("esg_governance"),
            )
            for item in raw_meta
        ]

    def get_esg_score(self, symbol: str) -> Optional[Dict[str, Any]]:
        """Retrieve curated ESG score for a given symbol."""
        from app.universe import get_esg_score_for_symbol
        return get_esg_score_for_symbol(symbol)

    def _is_synthetic_allowed(self) -> bool:
        """Synthetic data stands in for a failed real fetch only in tests."""
        return isinstance(self.provider, MockDataProvider) or settings.environment == "test"

    def _load_real_stale_cache(self, canonical: str) -> Optional[pd.DataFrame]:
        """Load cached parquet ignoring TTL, returning None if empty or synthetic."""
        if isinstance(self.provider, MockDataProvider):
            return None
        try:
            stale_df = self.cache.load_history(canonical, max_age_seconds=None)
        except Exception:
            return None
        if stale_df is None or stale_df.empty:
            return None
        if bool(getattr(stale_df, "attrs", {}).get("is_synthetic", False)):
            return None
        out = stale_df.copy()
        out.attrs["is_synthetic"] = False
        out.attrs["provenance"] = "stale_cache"
        return out

    def _build_quote_from_df(
        self,
        canonical: str,
        df: pd.DataFrame,
        is_synthetic: bool = False,
        provenance: str = "stale_cache",
    ) -> Dict[str, Any]:
        """Derive a StockQuote dictionary from an OHLCV DataFrame."""
        meta = _SYMBOL_MAP.get(canonical, {"name": canonical, "sector": "Unknown"})
        last_row = df.iloc[-1]
        prev_row = df.iloc[-2] if len(df) > 1 else last_row

        last_close = float(last_row["close"])
        prev_close = float(prev_row["close"])
        change = last_close - prev_close
        change_pct = (change / prev_close * 100.0) if prev_close else 0.0

        day_high = float(last_row["high"]) if "high" in df.columns else last_close
        day_low = float(last_row["low"]) if "low" in df.columns else last_close
        volume = float(last_row["volume"]) if "volume" in df.columns else 0.0

        trailing_52w = df.tail(252)
        week_52_high = (
            round(float(trailing_52w["high"].max()), 2)
            if "high" in trailing_52w.columns
            else round(float(trailing_52w["close"].max()), 2)
        )
        week_52_low = (
            round(float(trailing_52w["low"].min()), 2)
            if "low" in trailing_52w.columns
            else round(float(trailing_52w["close"].min()), 2)
        )

        last_idx = df.index[-1]
        if pd.notna(last_idx) and hasattr(last_idx, "isoformat"):
            ts = (
                last_idx.tz_localize(timezone.utc).isoformat()
                if getattr(last_idx, "tzinfo", None) is None
                else last_idx.isoformat()
            )
        else:
            ts = datetime.now(timezone.utc).isoformat()

        return {
            "symbol": canonical,
            "name": meta.get("name", canonical),
            "sector": meta.get("sector", "Unknown"),
            "current_price": round(last_close, 2),
            "day_change": round(change, 2),
            "day_change_pct": round(change_pct, 2),
            "day_high": round(day_high, 2),
            "day_low": round(day_low, 2),
            "volume": volume,
            "timestamp": ts,
            "previous_close": round(prev_close, 2),
            "week_52_high": week_52_high,
            "week_52_low": week_52_low,
            "is_synthetic": is_synthetic,
            "provenance": provenance,
        }

    def _should_save_to_cache(self, df: pd.DataFrame) -> bool:
        """Prevent synthetic or test data from poisoning the persistent cache directory."""
        is_synthetic = bool(getattr(df, "attrs", {}).get("is_synthetic", False))
        is_mock_provider = isinstance(self.provider, MockDataProvider)
        is_default_cache_dir = self.cache.cache_dir.resolve() == settings.cache_dir.resolve()

        if is_default_cache_dir and (
            settings.environment == "test" or is_synthetic or is_mock_provider
        ):
            return False

        if is_synthetic and not is_mock_provider:
            return False

        return True

    def get_history(
        self,
        symbol: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        force_refresh: bool = False,
    ) -> pd.DataFrame:
        """Get cleaned, validated OHLCV history with returns computed.

        Resolution order:
        1. Valid (unexpired) local Parquet cache (unless ``force_refresh=True``).
        2. Configured provider fetch (caching valid real data when eligible).
        3. Stale real local Parquet cache (ignoring TTL) when provider fails/empty.
        4. Synthetic ``MockDataProvider`` fallback only when ENVIRONMENT=test; otherwise an empty
           frame with provenance "unavailable".
        """
        canonical = normalize_symbol(symbol)
        df: Optional[pd.DataFrame] = None
        is_synthetic = False
        provenance = "yahoo_finance_live"

        if not force_refresh and self.cache.has_valid_cache(canonical):
            cached_df = self.cache.load_history(canonical)
            if cached_df is not None and not cached_df.empty:
                df = cached_df.copy()
                is_synthetic = (
                    isinstance(self.provider, MockDataProvider)
                    or bool(getattr(cached_df, "attrs", {}).get("is_synthetic", False))
                )
                provenance = (
                    "synthetic_mock"
                    if is_synthetic
                    else str(getattr(cached_df, "attrs", {}).get("provenance", "local_cache"))
                )

        if df is None or df.empty:
            try:
                live_df = self.provider.fetch_history(
                    canonical, start_date=start_date, end_date=end_date
                )
            except Exception:
                live_df = None

            if live_df is not None and not live_df.empty:
                is_synthetic = bool(getattr(live_df, "attrs", {}).get("is_synthetic", False))
                default_prov = "synthetic_mock" if is_synthetic else "yahoo_finance_live"
                provenance = str(getattr(live_df, "attrs", {}).get("provenance", default_prov))
                df = calculate_returns(live_df)
                df.attrs["is_synthetic"] = is_synthetic
                df.attrs["provenance"] = provenance
                if self.auto_cache and self._should_save_to_cache(df):
                    self.cache.save_history(canonical, df)
            else:
                stale_df = self._load_real_stale_cache(canonical)
                if stale_df is not None:
                    df = stale_df
                    is_synthetic = False
                    provenance = "stale_cache"
                elif not isinstance(self.provider, MockDataProvider) and self._is_synthetic_allowed():
                    mock_df = MockDataProvider().fetch_history(
                        canonical, start_date=start_date, end_date=end_date
                    )
                    if mock_df is not None and not mock_df.empty:
                        df = calculate_returns(mock_df)
                        is_synthetic = True
                        provenance = "synthetic_mock"

        if df is None or df.empty:
            empty_df = pd.DataFrame()
            empty_df.attrs["is_synthetic"] = True
            empty_df.attrs["provenance"] = "unavailable"
            return empty_df

        # Slice by requested dates if provided
        if start_date:
            df = df.loc[df.index >= pd.to_datetime(start_date)].copy()
        if end_date:
            df = df.loc[df.index <= pd.to_datetime(end_date)].copy()

        if not df.empty and "daily_return" not in df.columns:
            df = calculate_returns(df)

        df.attrs["is_synthetic"] = is_synthetic
        df.attrs["provenance"] = provenance
        return df

    def get_daily_returns(
        self,
        symbol: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> pd.Series:
        """Get daily return series for a given ticker."""
        df = self.get_history(symbol, start_date=start_date, end_date=end_date)
        if df.empty or "daily_return" not in df.columns:
            return pd.Series(dtype=float)
        return df["daily_return"]

    def get_latest_quote(
        self,
        symbol: str,
        ttl_seconds: float = 60.0,
    ) -> StockQuote:
        """Retrieve the latest real quote for a ticker with in-memory caching.

        Falls back to the last real cached close (provenance "stale_cache"); raises
        MarketDataUnavailableError when there is none (never a simulated price outside tests).
        """
        canonical = normalize_symbol(symbol)
        now = time.time()
        if canonical in self._quote_cache:
            ts, cached_quote = self._quote_cache[canonical]
            if (now - ts) < ttl_seconds:
                if not cached_quote.is_synthetic or self._is_synthetic_allowed():
                    return cached_quote

        quote_dict: Optional[Dict[str, Any]] = None
        try:
            quote_dict = self.provider.fetch_quote(canonical)
        except Exception:
            quote_dict = None

        if not quote_dict:
            stale_df = self._load_real_stale_cache(canonical)
            if stale_df is not None:
                quote_dict = self._build_quote_from_df(
                    canonical,
                    stale_df,
                    is_synthetic=False,
                    provenance="stale_cache",
                )
            elif not isinstance(self.provider, MockDataProvider) and self._is_synthetic_allowed():
                quote_dict = MockDataProvider().fetch_quote(canonical)
                quote_dict["is_synthetic"] = True
                quote_dict["provenance"] = "synthetic_mock"
            else:
                raise MarketDataUnavailableError(f"No live or cached data available for {canonical}")

        quote = StockQuote(**quote_dict)
        self._quote_cache[canonical] = (now, quote)
        return quote

    def get_aligned_dataset(
        self,
        symbols: List[str],
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        field: str = "close",
    ) -> pd.DataFrame:
        """Return a multi-asset aligned matrix (Date index, Columns = symbols)

        Uses NIFTY 50 index (^NSEI) trading calendar as the alignment anchor,
        forward-filling any individual stock holidays/trading halts to prevent lookahead bias.
        """
        canonical_symbols = [normalize_symbol(s) for s in symbols]

        # Anchor against benchmark index calendar
        benchmark_df = self.get_history("^NSEI", start_date=start_date, end_date=end_date)
        if not benchmark_df.empty:
            calendar_dates = benchmark_df.index
        else:
            # Fallback to first available stock calendar
            first_df = (
                self.get_history(canonical_symbols[0], start_date=start_date, end_date=end_date)
                if canonical_symbols
                else pd.DataFrame()
            )
            calendar_dates = first_df.index if not first_df.empty else pd.date_range("2020-01-01", periods=10, freq="B")

        aligned_cols = {}
        for sym in canonical_symbols:
            stock_df = self.get_history(sym, start_date=start_date, end_date=end_date)
            if stock_df.empty:
                continue

            target_field = "adj_close" if field in ("adj_close", "close") and "adj_close" in stock_df.columns else field
            if target_field not in stock_df.columns:
                target_field = "close" if "close" in stock_df.columns else stock_df.columns[0]

            aligned_stock = align_to_trading_calendar(stock_df, calendar_dates)
            aligned_cols[sym] = aligned_stock[target_field]

        aligned_matrix = pd.DataFrame(aligned_cols, index=calendar_dates)
        aligned_matrix.dropna(how="all", inplace=True)
        aligned_matrix.ffill(inplace=True)

        return aligned_matrix

    def sync_universe(
        self,
        symbols: Optional[List[str]] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> SyncResult:
        """Batch-sync and cache historical market data for universe stocks."""
        target_symbols = symbols or get_universe_symbols(include_benchmarks=True)
        target_symbols = [normalize_symbol(s) for s in target_symbols]

        successful = 0
        failed = []

        for sym in target_symbols:
            try:
                df = self.provider.fetch_history(sym, start_date=start_date, end_date=end_date)
                if df is not None and not df.empty:
                    df = calculate_returns(df)
                    if self._should_save_to_cache(df):
                        self.cache.save_history(sym, df)
                    successful += 1
                else:
                    failed.append(sym)
            except Exception:
                failed.append(sym)

        return SyncResult(
            total_symbols=len(target_symbols),
            successful_symbols=successful,
            failed_symbols=failed,
            cache_path=str(self.cache.cache_dir),
            synced_at=datetime.now(timezone.utc).isoformat(),
        )

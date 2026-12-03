"""Live market ticks over Server-Sent Events, from real quotes only.

The stream polls MarketDataService.get_latest_quote (Yahoo Finance in development and
production). That service keeps each quote for 60 seconds per process, so however many
clients are connected the upstream sees about one request per symbol per minute, and the
stream sends a tick only when a symbol's price or volume actually changed.

During NSE market hours (Mon-Fri 09:15-15:30 IST) it polls every `interval_seconds`. Outside
them it is silent apart from keep-alive pings: no tick is invented, and a quote that could only
be served from the stale cache is not sent as if it were live. There is no simulated price here.
"""

import asyncio
import json
import time
from datetime import datetime, time as clock_time, timedelta, timezone
from typing import Any, AsyncGenerator, Callable, Dict, List, Optional, Tuple

from app.schemas.alerts import MarketTick
from app.data.service import MarketDataService

DEFAULT_SYMBOLS = ["^NSEI", "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "GOLDBEES"]
IST = timezone(timedelta(hours=5, minutes=30))


def is_indian_market_open(now: Optional[datetime] = None) -> bool:
    """True during NSE trading hours: Monday to Friday, 09:15 to 15:30 IST (holidays are not modelled)."""
    current = (now or datetime.now(IST)).astimezone(IST)
    if current.weekday() >= 5:
        return False
    return clock_time(9, 15) <= current.time() <= clock_time(15, 30)


class MarketTickStream:
    """Builds the SSE tick stream from real quotes."""

    def __init__(
        self,
        market_service: MarketDataService,
        is_market_open: Callable[[], bool] = is_indian_market_open,
    ):
        self.market_service = market_service
        self.is_market_open = is_market_open

    def fetch_tick(self, symbol: str) -> Optional[MarketTick]:
        """The latest real quote of `symbol` as a tick, or None when there is none to send.

        Blocking (it may call the quote provider): run it off the event loop.
        """
        try:
            quote = self.market_service.get_latest_quote(symbol)
        except Exception:
            return None
        if quote.current_price <= 0 or quote.provenance == "stale_cache":
            return None
        return MarketTick(
            symbol=quote.symbol,
            price=quote.current_price,
            change=quote.day_change,
            change_pct=quote.day_change_pct,
            high=quote.day_high,
            low=quote.day_low,
            volume=quote.volume,
            timestamp=datetime.now(timezone.utc).isoformat(),
            previous_close=quote.previous_close,
            is_synthetic=quote.is_synthetic,
            provenance=quote.provenance,
        )

    @staticmethod
    def format_sse_event(event: str, data: Any) -> str:
        """Format an SSE frame conforming to the W3C EventSource standard."""
        serialized = json.dumps(data) if not isinstance(data, str) else data
        return f"event: {event}\ndata: {serialized}\n\n"

    async def stream_ticks(
        self,
        symbols: Optional[List[str]] = None,
        interval_seconds: float = 15.0,
        ping_interval_seconds: float = 15.0,
        max_ticks: Optional[int] = None,
    ) -> AsyncGenerator[str, None]:
        """Yield SSE chunks: a "tick" per changed quote in market hours, and periodic "ping"s always."""
        target_symbols = symbols or DEFAULT_SYMBOLS
        last_sent: Dict[str, Tuple[float, float]] = {}
        last_ping = time.monotonic()
        next_poll = 0.0
        ticks_yielded = 0

        def ping_due() -> bool:
            return time.monotonic() - last_ping >= ping_interval_seconds

        def ping() -> str:
            nonlocal last_ping
            last_ping = time.monotonic()
            return self.format_sse_event("ping", {"timestamp": datetime.now(timezone.utc).isoformat()})

        while True:
            if time.monotonic() >= next_poll:
                next_poll = time.monotonic() + interval_seconds
                if self.is_market_open():
                    for sym in target_symbols:
                        tick = await asyncio.to_thread(self.fetch_tick, sym)
                        if ping_due():  # a slow provider must not silence the connection
                            yield ping()
                        if tick is None or last_sent.get(tick.symbol) == (tick.price, tick.volume):
                            continue
                        last_sent[tick.symbol] = (tick.price, tick.volume)
                        yield self.format_sse_event("tick", tick.model_dump())
                        ticks_yielded += 1
                        if max_ticks is not None and ticks_yielded >= max_ticks:
                            return

            if ping_due():
                yield ping()

            await asyncio.sleep(max(0.0, min(next_poll, last_ping + ping_interval_seconds) - time.monotonic()))

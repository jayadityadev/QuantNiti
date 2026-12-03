"""Server-Sent Events (SSE) streaming routes for real-time market data."""

import asyncio
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse

from app.api.deps import TickStreamDep
from app.universe import normalize_symbol

router = APIRouter(prefix="/stream", tags=["Streaming"])


@router.get("/ticks")
async def stream_ticks(
    stream: TickStreamDep,
    symbols: Optional[str] = Query(None, description="Comma-separated list of symbols (e.g. RELIANCE,TCS,^NSEI)"),
    interval: float = Query(15.0, ge=5.0, le=300.0, description="Seconds between polls of the quotes during market hours"),
    max_ticks: Optional[int] = Query(None, ge=1, description="Limit ticks to stream before closing"),
):
    """Server-Sent Events: real quotes during NSE market hours (09:15-15:30 IST, Mon-Fri), pings otherwise.

    A tick is sent when a symbol's real price or volume changed; there are no simulated ticks, and
    outside market hours the stream carries only keep-alive pings. Public (EventSource cannot send a token).
    """
    sym_list = None
    if symbols:
        sym_list = [normalize_symbol(s.strip()) for s in symbols.split(",") if s.strip()]
        if len(sym_list) > 20:
            raise HTTPException(status_code=400, detail="Maximum 20 symbols allowed for streaming")

    async def event_publisher():
        try:
            async for sse_chunk in stream.stream_ticks(
                symbols=sym_list,
                interval_seconds=interval,
                max_ticks=max_ticks,
            ):
                yield sse_chunk
        except (asyncio.CancelledError, GeneratorExit):
            # Client disconnected gracefully
            pass

    return StreamingResponse(
        event_publisher(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
            "Content-Type": "text/event-stream",
        },
    )

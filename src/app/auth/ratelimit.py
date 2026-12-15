"""A small in-process sliding-window rate limiter for the sign-in routes.

State lives in this process, which is right while the API runs as one worker (the
deployment sets WEB_CONCURRENCY=1). With several workers each would count separately, so the
effective limit would be the configured one times the worker count.
"""

import threading
import time
from collections import defaultdict, deque
from typing import Deque, Dict

from fastapi import HTTPException, Request, status


class RateLimiter:
    """Allow at most `max_calls` per `window_seconds` for each key."""

    def __init__(self, max_calls: int, window_seconds: float):
        self.max_calls = max_calls
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str) -> None:
        """Record a call for `key`; raise 429 with Retry-After when it is over the limit."""
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] >= self.window_seconds:
                hits.popleft()
            if len(hits) >= self.max_calls:
                retry_after = max(1, int(self.window_seconds - (now - hits[0])) + 1)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Please wait a moment and try again.",
                    headers={"Retry-After": str(retry_after)},
                )
            hits.append(now)
            if len(self._hits) > 10_000:  # bound memory: drop keys whose window has passed
                for stale in [k for k, h in self._hits.items() if not h or now - h[-1] >= self.window_seconds]:
                    del self._hits[stale]

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


# Per client address, and for login also per account so one address rotating cannot guess forever.
LOGIN_BY_ADDRESS = RateLimiter(max_calls=10, window_seconds=60)
LOGIN_BY_ACCOUNT = RateLimiter(max_calls=8, window_seconds=300)
REGISTER_BY_ADDRESS = RateLimiter(max_calls=5, window_seconds=600)
CHAT_BY_USER = RateLimiter(max_calls=20, window_seconds=60)

ALL_LIMITERS = (LOGIN_BY_ADDRESS, LOGIN_BY_ACCOUNT, REGISTER_BY_ADDRESS, CHAT_BY_USER)


def client_address(request: Request) -> str:
    """The caller's address (uvicorn applies X-Forwarded-For behind the proxy when configured to)."""
    return request.client.host if request.client else "unknown"

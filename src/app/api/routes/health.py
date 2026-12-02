"""Health check routes."""

import asyncio

from fastapi import APIRouter
from sqlalchemy import text

from app.db import session as db_session

router = APIRouter(tags=["Health"])


def database_backend() -> str:
    """Dialect of the configured async engine ("postgresql" or "sqlite"), never the URL."""
    return db_session.engine.dialect.name


@router.get("/health")
def health_check():
    """Service health check endpoint. Does no I/O, so frequent probes stay cheap."""
    return {
        "status": "healthy",
        "service": "quantniti",
        "database": database_backend(),
    }


@router.get("/health/db")
async def database_health_check():
    """Run SELECT 1 against the configured database and report connectivity."""
    result = {"database": database_backend(), "connected": False}

    async def ping() -> None:
        async with db_session.engine.connect() as conn:
            await conn.execute(text("SELECT 1"))

    try:
        await asyncio.wait_for(ping(), timeout=10)
        result["connected"] = True
    except Exception as exc:
        result["error"] = type(exc).__name__
    return result

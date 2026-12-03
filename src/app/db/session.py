"""The one database engine, session factory and request-scoped session for QuantNiti.

One synchronous SQLAlchemy engine serves auth, portfolios, reviews, alerts and push
subscriptions: Neon PostgreSQL (psycopg) when DATABASE_URL is set, otherwise a single
SQLite file under the data directory. Request handlers run in FastAPI's threadpool, so a
plain synchronous engine is all the heavy (pandas, sklearn) code needs.

The schema is owned by Alembic (see app.db.migrate); tests build it with `create_schema`.
"""

import logging
import re
from pathlib import Path
from typing import Iterator, Optional

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.db.base import Base

logger = logging.getLogger("quantniti.db")


def sqlite_fallback_url() -> str:
    """The single SQLite file used when DATABASE_URL is not set."""
    data_dir = Path(settings.data_dir)
    data_dir.mkdir(parents=True, exist_ok=True)
    return f"sqlite:///{(data_dir / 'quantniti.db').as_posix()}"


def normalize_database_url(url: Optional[str]) -> str:
    """Return the SQLAlchemy URL for DATABASE_URL: psycopg for PostgreSQL, SQLite when unset.

    libpq query parameters such as sslmode and channel_binding (present in Neon URLs) are
    understood by psycopg, so the query string is left alone.
    """
    if not url or not url.strip():
        return sqlite_fallback_url()
    raw = url.strip()
    # The async drivers (asyncpg, aiosqlite) are gone; URLs written for them still work.
    for prefix in ("postgres://", "postgresql://", "postgresql+asyncpg://"):
        if raw.startswith(prefix):
            raw = "postgresql+psycopg://" + raw[len(prefix):]
            # asyncpg spelled libpq's sslmode as ssl; psycopg rejects "ssl".
            return re.sub(r"([?&])ssl=", r"\1sslmode=", raw)
    if raw.startswith("sqlite+aiosqlite://"):
        return "sqlite://" + raw[len("sqlite+aiosqlite://"):]
    return raw


def create_db_engine(url: str, echo: bool = False) -> Engine:
    """Create an engine with the right options for the database behind `url`."""
    if url.startswith("sqlite"):
        in_memory = url in ("sqlite://", "sqlite:///:memory:")
        engine = create_engine(
            url,
            echo=echo,
            connect_args={"check_same_thread": False},
            # One shared connection keeps an in-memory database alive across threads.
            poolclass=StaticPool if in_memory else None,
        )

        @event.listens_for(engine, "connect")
        def _sqlite_pragmas(dbapi_connection, connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            if not in_memory:
                cursor.execute("PRAGMA journal_mode=WAL")
            cursor.close()

        return engine
    return create_engine(url, echo=echo, pool_pre_ping=True, pool_size=5, max_overflow=10,
                         connect_args={"connect_timeout": 10})


def make_session_factory(bind: Engine) -> "sessionmaker[Session]":
    return sessionmaker(bind=bind, expire_on_commit=False, autoflush=False)


DATABASE_URL = normalize_database_url(settings.database_url)
engine: Engine = create_db_engine(DATABASE_URL)
SessionLocal = make_session_factory(engine)


def create_schema(target: Optional[Engine] = None) -> None:
    """Create every table straight from the ORM metadata. For tests; deployments use Alembic."""
    Base.metadata.create_all(target or engine)


def get_db() -> Iterator[Session]:
    """FastAPI dependency yielding a session, committed when the request succeeds."""
    with SessionLocal() as session:
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise

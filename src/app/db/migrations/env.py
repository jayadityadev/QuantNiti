"""Alembic environment: migrations run on the application's own engine (app.db.session)."""

from alembic import context

from app.db.base import Base
from app.db.session import engine as app_engine
import app.db.models  # noqa: F401  (registers every table on Base.metadata)

target_metadata = Base.metadata


def _run(connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        render_as_batch=connection.dialect.name == "sqlite",
    )
    context.run_migrations()


def run_migrations_offline() -> None:
    context.configure(
        url=str(app_engine.url),
        target_metadata=target_metadata,
        literal_binds=True,
        render_as_batch=app_engine.dialect.name == "sqlite",
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    # A caller (app.db.migrate, tests) may hand in an open connection.
    connection = context.config.attributes.get("connection")
    if connection is None:
        with app_engine.begin() as connection:
            _run(connection)
    else:
        _run(connection)


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()

"""Run the Alembic migrations that own the QuantNiti schema.

    python -m app.db.migrate          # upgrade the configured database to head

Migrations are additive only: they never drop or alter existing tables or columns and
never delete data. The API runs this on startup (see app.api.app); the same command is
safe to run by hand.
"""

import logging
from pathlib import Path
from typing import Optional

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine

logger = logging.getLogger("quantniti.db")

MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


def _config(connection) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS_DIR))
    config.attributes["connection"] = connection
    return config


def upgrade_to_head(target: Optional[Engine] = None, revision: str = "head") -> None:
    """Bring the database behind `target` (default: the application engine) up to `revision`."""
    from app.db.session import engine

    with (target or engine).begin() as connection:
        command.upgrade(_config(connection), revision)
    logger.info("QuantNiti database schema is at revision %s.", revision)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    upgrade_to_head()

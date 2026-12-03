"""Additive, re-runnable DDL helpers shared by the migrations.

Each helper does nothing when the object already exists, so a revision is safe to apply to a
database that a partially applied earlier run or a hand-made change already touched.
"""

from alembic import op
import sqlalchemy as sa


def has_table(name: str) -> bool:
    return sa.inspect(op.get_bind()).has_table(name)


def has_column(table: str, column: str) -> bool:
    return any(c["name"] == column for c in sa.inspect(op.get_bind()).get_columns(table))


def add_column_if_missing(table: str, column: sa.Column, index: bool = False, foreign_key: str = "") -> None:
    """Add a nullable column (optionally indexed). `foreign_key` ("users.id") is enforced on
    PostgreSQL only: SQLite cannot add a constraint to an existing table."""
    if has_column(table, column.name):
        return
    op.add_column(table, column)
    if index:
        op.create_index(f"ix_{table}_{column.name}", table, [column.name])
    if foreign_key and op.get_bind().dialect.name != "sqlite":
        target_table, target_column = foreign_key.split(".")
        op.create_foreign_key(
            f"fk_{table}_{column.name}", table, target_table, [column.name], [target_column], ondelete="CASCADE"
        )


def create_table_if_missing(name: str, *items, indexes=()) -> None:
    """Create a table and its (name, columns, unique) indexes unless it exists."""
    if has_table(name):
        return
    op.create_table(name, *items)
    for index_name, index_columns, unique in indexes:
        op.create_index(index_name, name, index_columns, unique=unique)

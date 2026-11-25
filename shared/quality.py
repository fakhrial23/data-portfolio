"""Data-quality checks. Each returns a list of failure messages (empty list = passed)."""

from __future__ import annotations

import psycopg
from psycopg import sql


def check_unique(conn: psycopg.Connection, schema: str, table: str, *columns: str) -> list[str]:
    cols = sql.SQL(", ").join(sql.Identifier(c) for c in columns)
    query = sql.SQL(
        "SELECT count(*) FROM (SELECT {cols} FROM {t} GROUP BY {cols} HAVING count(*) > 1) d"
    ).format(cols=cols, t=sql.Identifier(schema, table))
    dupes = conn.execute(query).fetchone()[0]
    if dupes:
        return [f"{schema}.{table}: {dupes} duplicated key(s) on ({', '.join(columns)})"]
    return []


def check_not_null(conn: psycopg.Connection, schema: str, table: str, column: str) -> list[str]:
    query = sql.SQL("SELECT count(*) FROM {t} WHERE {c} IS NULL").format(
        t=sql.Identifier(schema, table), c=sql.Identifier(column)
    )
    nulls = conn.execute(query).fetchone()[0]
    return [f"{schema}.{table}.{column}: {nulls} NULL value(s)"] if nulls else []


def check_row_count(
    conn: psycopg.Connection, schema: str, table: str, *, minimum: int, maximum: int | None = None
) -> list[str]:
    query = sql.SQL("SELECT count(*) FROM {t}").format(t=sql.Identifier(schema, table))
    n = conn.execute(query).fetchone()[0]
    if n < minimum or (maximum is not None and n > maximum):
        return [f"{schema}.{table}: {n} rows, expected between {minimum} and {maximum or 'inf'}"]
    return []


def check_values_in_range(
    conn: psycopg.Connection, schema: str, table: str, column: str, low, high
) -> list[str]:
    """Flag rows outside [low, high] (works for numbers and dates; pass matching literals)."""
    query = sql.SQL("SELECT count(*) FROM {t} WHERE {c} < %s OR {c} > %s").format(
        t=sql.Identifier(schema, table), c=sql.Identifier(column)
    )
    bad = conn.execute(query, (low, high)).fetchone()[0]
    if bad:
        return [f"{schema}.{table}.{column}: {bad} value(s) outside [{low}, {high}]"]
    return []


class Checks:
    """Collects data-quality checks so the pipeline can report how many ran and which failed.

    Use it in a project's python/checks.py:

        def run(conn, schema):
            checks = Checks(conn, schema)
            checks.unique("fct_orders", "order_id")
            checks.not_null("fct_orders", "order_date")
            checks.custom("payments reconcile", my_failures_list)
            return checks

    shared.cli accepts the returned Checks (or a plain list of failure strings), stops on any
    failure, and writes the check count to outputs/quality.json for the website.
    """

    def __init__(self, conn: psycopg.Connection, schema: str):
        self.conn = conn
        self.schema = schema
        self.count = 0
        self.failures: list[str] = []

    def _record(self, failures: list[str]) -> None:
        self.count += 1
        self.failures += failures

    def unique(self, table: str, *columns: str) -> None:
        self._record(check_unique(self.conn, self.schema, table, *columns))

    def not_null(self, table: str, column: str) -> None:
        self._record(check_not_null(self.conn, self.schema, table, column))

    def row_count(self, table: str, *, minimum: int, maximum: int | None = None) -> None:
        self._record(
            check_row_count(self.conn, self.schema, table, minimum=minimum, maximum=maximum)
        )

    def in_range(self, table: str, column: str, low, high) -> None:
        self._record(check_values_in_range(self.conn, self.schema, table, column, low, high))

    def custom(self, name: str, failures: list[str]) -> None:
        """Record a project-specific check; `failures` is empty when it passed."""
        self._record([f"{name}: {message}" for message in failures])

"""Turn an analysis query into a small JSON file that the website embeds."""

from __future__ import annotations

import datetime as dt
import decimal
import json
from pathlib import Path

import psycopg

# The site ships these files to every visitor, so keep them small. Aggregate in SQL.
MAX_ROWS = 5000


def _json_default(value):
    if isinstance(value, decimal.Decimal):
        return float(value)
    if isinstance(value, dt.datetime | dt.date):
        return value.isoformat()
    raise TypeError(f"Cannot serialise {type(value).__name__}")


def rows_to_json(columns: list[str], rows: list[tuple]) -> str:
    """Rows as a JSON array of objects, stable formatting so git diffs stay readable."""
    if len(rows) > MAX_ROWS:
        raise ValueError(f"{len(rows)} rows exceeds the {MAX_ROWS}-row limit; aggregate in SQL")
    records = [dict(zip(columns, row, strict=True)) for row in rows]
    return json.dumps(records, indent=1, default=_json_default, ensure_ascii=False) + "\n"


def export_query(conn: psycopg.Connection, query: str, out_path: Path) -> int:
    """Run `query` and write the result to out_path. Returns the row count."""
    cur = conn.execute(query)  # type: ignore[arg-type]
    columns = [c.name for c in cur.description or []]
    rows = cur.fetchall()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(rows_to_json(columns, rows), encoding="utf-8", newline="\n")
    return len(rows)

"""Download the dataset (if missing) and load every file into the project schema as raw text.

Called by `python -m shared.cli run <category>/<slug>`. Keep this file to I/O only: typing,
cleaning and business rules belong in sql/01_staging so they are visible in SQL.
"""

from __future__ import annotations

from pathlib import Path

import psycopg

# from shared.db import load_csv_as_text


def load(conn: psycopg.Connection, schema: str, raw_dir: Path) -> None:
    raw_dir.mkdir(parents=True, exist_ok=True)
    # 1. Download into raw_dir if the files are not there yet (record the source in project.yaml).
    # 2. For each CSV:  load_csv_as_text(conn, schema, "raw_<table>", raw_dir / "<file>.csv")
    raise NotImplementedError("Implement load() for this project")

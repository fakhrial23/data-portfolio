"""Load LendingClub's loan_train.csv into the project schema as raw text.

I/O only: typing, cleaning and business rules live in sql/01_staging so they stay visible.
Free-text and identifying columns are dropped BEFORE loading, so they never reach the database.
Download: Kaggle competition "loan-default-pred" (loan_train.csv); put the file in data/raw/.
"""

from __future__ import annotations

import csv
from pathlib import Path

import psycopg

from shared.db import load_csv_as_text

SOURCE_FILE = "loan_train.csv"
SLIM_FILE = "loan_train.slim.csv"

# Free text or identifying: kept out of the database and out of every output. `id` stays as the key.
EXCLUDED_COLUMNS = ("desc", "title", "emp_title", "url", "member_id", "zip_code")


def slim_csv(src: Path, dest: Path) -> int:
    """Write `src` without EXCLUDED_COLUMNS to `dest`; return the number of data rows."""
    with src.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.reader(handle)
        header = next(reader)
        missing = [name for name in EXCLUDED_COLUMNS if name not in header]
        if missing:
            raise ValueError(
                f"{src.name} has no column {', '.join(missing)}: the file layout changed, "
                "re-check which columns are free text or identifying before loading."
            )
        keep = [i for i, name in enumerate(header) if name not in EXCLUDED_COLUMNS]
        rows = 0
        with dest.open("w", newline="", encoding="utf-8") as out:
            writer = csv.writer(out)
            writer.writerow([header[i] for i in keep])
            for record in reader:
                writer.writerow([record[i] for i in keep])
                rows += 1
    return rows


def load(conn: psycopg.Connection, schema: str, raw_dir: Path) -> None:
    source = raw_dir / SOURCE_FILE
    if not source.is_file():
        raise FileNotFoundError(
            f"Missing {source}. Download loan_train.csv from the Kaggle competition "
            "'loan-default-pred' (see the docstring of this file) and put it there."
        )
    slim = raw_dir / SLIM_FILE
    slim_csv(source, slim)
    rows = load_csv_as_text(conn, schema, "raw_loans", slim)
    print(f"   raw_loans: {rows:,} rows")

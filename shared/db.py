"""PostgreSQL helpers. One schema per project; raw files load as text, SQL casts them later."""

from __future__ import annotations

import csv
from pathlib import Path

import psycopg
from psycopg import sql

from shared.config import database_url


def connect() -> psycopg.Connection:
    # prepare_threshold=None keeps this working behind Supabase's transaction pooler too.
    return psycopg.connect(database_url(), autocommit=True, prepare_threshold=None)


def create_schema(conn: psycopg.Connection, schema: str) -> None:
    conn.execute(sql.SQL("CREATE SCHEMA IF NOT EXISTS {}").format(sql.Identifier(schema)))


def drop_schema(conn: psycopg.Connection, schema: str) -> None:
    conn.execute(sql.SQL("DROP SCHEMA IF EXISTS {} CASCADE").format(sql.Identifier(schema)))


def sql_files(directory: Path) -> list[Path]:
    """The .sql files of a stage folder in run order (alphabetical, so prefix them 01_, 02_...)."""
    return sorted(directory.glob("*.sql"))


def set_search_path(conn: psycopg.Connection, schema: str) -> None:
    """Make `schema` the default so project SQL needs no schema prefix."""
    conn.execute(sql.SQL("SET search_path TO {}").format(sql.Identifier(schema)))


def run_sql_file(conn: psycopg.Connection, schema: str, path: Path) -> None:
    """Run one SQL file with the project schema as the default."""
    set_search_path(conn, schema)
    conn.execute(path.read_text(encoding="utf-8"))  # type: ignore[arg-type]


def load_csv_as_text(conn: psycopg.Connection, schema: str, table: str, csv_path: Path) -> int:
    """Create (or replace) schema.table with all-text columns taken from the CSV header, then COPY.

    Raw layer only: keep everything as text and do the typing/cleaning in 01_staging SQL, so the
    cleaning rules stay visible in SQL. Returns the number of rows loaded.
    """
    # Files must be UTF-8 (convert first if not); COPY sends the bytes as-is.
    with csv_path.open(newline="", encoding="utf-8-sig") as handle:
        header = next(csv.reader(handle))
    if not header or any(not name.strip() for name in header):
        raise ValueError(f"{csv_path} has an empty column name in its header")

    columns = sql.SQL(", ").join(sql.SQL("{} text").format(sql.Identifier(c)) for c in header)
    table_id = sql.Identifier(schema, table)
    conn.execute(sql.SQL("DROP TABLE IF EXISTS {}").format(table_id))
    conn.execute(sql.SQL("CREATE TABLE {} ({})").format(table_id, columns))

    copy = sql.SQL("COPY {} FROM STDIN WITH (FORMAT csv, HEADER true)").format(table_id)
    with conn.cursor() as cur:
        with cur.copy(copy) as writer, csv_path.open("rb") as raw:
            while chunk := raw.read(1 << 20):
                writer.write(chunk)
        loaded = cur.rowcount  # only known once the COPY block has finished
    return loaded

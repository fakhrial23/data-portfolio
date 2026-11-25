"""Runs against a real database. Skipped unless DATABASE_URL is available (.env or environment).

Uses a throw-away schema that is dropped afterwards, so it is safe on the Supabase project.
"""

import json
import uuid

import pytest

from shared import db, quality
from shared.config import ConfigError, database_url
from shared.export import export_query

try:
    database_url()
    HAVE_DB = True
except ConfigError:
    HAVE_DB = False

pytestmark = pytest.mark.skipif(not HAVE_DB, reason="DATABASE_URL not set")


@pytest.fixture
def conn_and_schema():
    schema = f"test_{uuid.uuid4().hex[:10]}"
    with db.connect() as conn:
        db.create_schema(conn, schema)
        db.set_search_path(conn, schema)
        try:
            yield conn, schema
        finally:
            db.drop_schema(conn, schema)


def test_csv_loads_as_text_and_quality_checks_see_problems(conn_and_schema, tmp_path):
    conn, schema = conn_and_schema
    csv_file = tmp_path / "orders.csv"
    csv_file.write_text("id,amount\n1,10.5\n1,20\n3,\n", encoding="utf-8")

    assert db.load_csv_as_text(conn, schema, "raw_orders", csv_file) == 3
    assert quality.check_unique(conn, schema, "raw_orders", "id")  # id 1 is duplicated
    assert quality.check_not_null(conn, schema, "raw_orders", "amount")  # empty -> NULL
    assert quality.check_row_count(conn, schema, "raw_orders", minimum=3, maximum=3) == []


def test_export_query_writes_json(conn_and_schema, tmp_path):
    conn, _ = conn_and_schema
    out = tmp_path / "out" / "x.json"
    assert export_query(conn, "SELECT 1 AS a, 'x' AS b", out) == 1
    assert json.loads(out.read_text(encoding="utf-8")) == [{"a": 1, "b": "x"}]

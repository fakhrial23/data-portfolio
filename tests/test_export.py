import datetime as dt
import decimal
import json

import pytest

from shared.export import MAX_ROWS, rows_to_json


def test_rows_become_objects_with_dates_and_decimals_serialised():
    text = rows_to_json(
        ["month", "revenue"], [(dt.date(2025, 1, 1), decimal.Decimal("10.50")), (None, 3)]
    )
    assert json.loads(text) == [
        {"month": "2025-01-01", "revenue": 10.5},
        {"month": None, "revenue": 3},
    ]
    assert text.endswith("\n")


def test_empty_result_is_an_empty_array():
    assert json.loads(rows_to_json(["a"], [])) == []


def test_too_many_rows_are_refused():
    with pytest.raises(ValueError, match="aggregate in SQL"):
        rows_to_json(["a"], [(i,) for i in range(MAX_ROWS + 1)])


def test_unserialisable_value_fails_loudly():
    with pytest.raises(TypeError):
        rows_to_json(["a"], [(object(),)])

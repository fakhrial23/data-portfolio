import json

from shared import cli
from shared.quality import Checks


def test_plain_failure_list_is_accepted():
    assert cli.normalise_check_result([]) == (0, [])
    assert cli.normalise_check_result(["bad"]) == (0, ["bad"])
    assert cli.normalise_check_result(None) == (0, [])


def test_checks_object_reports_count_and_failures():
    checks = Checks(conn=None, schema="s")
    checks.custom("a", [])
    checks.custom("b", ["x went wrong"])
    assert cli.normalise_check_result(checks) == (2, ["b: x went wrong"])


def test_quality_report_is_deterministic_and_has_no_timestamp(tmp_path):
    path = tmp_path / "outputs" / "quality.json"
    cli.write_quality_report(path, 7)
    first = path.read_text(encoding="utf-8")
    cli.write_quality_report(path, 7)
    assert path.read_text(encoding="utf-8") == first
    assert json.loads(first) == {"checks": 7, "passed": 7}

"""LendingClub project pipeline against a real database (throw-away schema, dropped afterwards).

Skipped unless DATABASE_URL is available. Uses the real loan_train.csv in the project's data/raw/.
"""

import importlib.util
import uuid
from pathlib import Path

import pytest

from shared import db
from shared.config import ConfigError, database_url

PROJECT = Path(__file__).resolve().parent.parent / "projects/fintech/lendingclub-grade-returns"
RAW = PROJECT / "data" / "raw"
EXCLUDED = ("desc", "title", "emp_title", "url", "member_id", "zip_code")

try:
    database_url()
    HAVE_DB = True
except ConfigError:
    HAVE_DB = False

pytestmark = [
    pytest.mark.skipif(not HAVE_DB, reason="DATABASE_URL not set"),
    pytest.mark.skipif(not (RAW / "loan_train.csv").is_file(), reason="loan_train.csv not present"),
]


def load_project_module(name: str):
    path = PROJECT / "python" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(f"lc_{name}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture(scope="module")
def built():
    """Load + staging + marts into a throw-away schema; yields (conn, schema)."""
    schema = f"test_lc_{uuid.uuid4().hex[:8]}"
    with db.connect() as conn:
        db.create_schema(conn, schema)
        try:
            load_project_module("load").load(conn, schema, RAW)
            for stage in ("01_staging", "02_marts"):
                for path in db.sql_files(PROJECT / "sql" / stage):
                    db.run_sql_file(conn, schema, path)
            db.set_search_path(conn, schema)
            yield conn, schema
        finally:
            db.drop_schema(conn, schema)


def scalar(conn, query):
    return conn.execute(query).fetchone()[0]


def test_fct_loans_has_one_row_per_loan(built):
    conn, _ = built
    assert scalar(conn, "SELECT count(*) FROM fct_loans") == 27003
    assert scalar(conn, "SELECT count(DISTINCT loan_id) FROM fct_loans") == 27003


def test_term_and_rate_are_typed(built):
    conn, _ = built
    terms = {r[0] for r in conn.execute("SELECT DISTINCT term_months FROM fct_loans")}
    assert terms == {36, 60}
    assert 0 < float(scalar(conn, "SELECT max(int_rate) FROM fct_loans")) < 0.3


def test_excluded_columns_not_in_schema(built):
    conn, schema = built
    found = conn.execute(
        "SELECT table_name, column_name FROM information_schema.columns "
        "WHERE table_schema = %s AND column_name = ANY(%s)",
        (schema, list(EXCLUDED)),
    ).fetchall()
    assert found == []


def test_vintages_cover_all_loans(built):
    conn, _ = built
    counts = dict(conn.execute("SELECT vintage, count(*) FROM fct_loans GROUP BY 1").fetchall())
    assert sum(counts.values()) == 27003
    assert counts["2007-2008"] == 1276
    assert set(counts) == {"2007-2008", "2009", "2010", "2011"}


def test_net_return_matches_profile(built):
    conn, _ = built
    overall = scalar(conn, "SELECT sum(net_cash)/sum(funded_amnt) - 1 FROM fct_loans")
    grade_a = scalar(
        conn, "SELECT sum(net_cash)/sum(funded_amnt) - 1 FROM fct_loans WHERE grade = 'A'"
    )
    assert float(overall) == pytest.approx(0.0966, abs=0.0005)
    assert float(grade_a) == pytest.approx(0.0714, abs=0.0005)


def test_loans_never_paid_have_null_months_not_dropped(built):
    conn, _ = built
    # whatever the count, those loans stay in fct_loans and carry NULL, never an error or 0.
    total = scalar(conn, "SELECT count(*) FROM fct_loans")
    with_months = scalar(conn, "SELECT count(months_to_last_payment) FROM fct_loans")
    never_paid = scalar(conn, "SELECT count(*) FROM stg_loans WHERE last_pymnt_d IS NULL")
    assert total == with_months + never_paid


def test_checks_pass_on_clean_data(built):
    conn, schema = built
    checks = load_project_module("checks").run(conn, schema)
    assert checks.failures == []
    assert checks.count >= 12


def test_checks_fail_on_bad_row(built):
    conn, schema = built
    checks_module = load_project_module("checks")
    with conn.transaction(force_rollback=True):
        conn.execute(
            "UPDATE stg_loans SET total_pymnt = total_pymnt + 100 "
            "WHERE loan_id = (SELECT min(loan_id) FROM stg_loans)"
        )
        failures = checks_module.run(conn, schema).failures
    assert any("cash received reconciles" in f for f in failures)
    # rolled back: the data is clean again
    assert checks_module.run(conn, schema).failures == []


def test_checks_fail_when_a_grade_is_corrupted(built):
    conn, schema = built
    checks_module = load_project_module("checks")
    with conn.transaction(force_rollback=True):
        conn.execute(
            "UPDATE fct_loans SET grade = 'Z' WHERE loan_id = (SELECT min(loan_id) FROM fct_loans)"
        )
        failures = checks_module.run(conn, schema).failures
    assert any("grade" in f for f in failures)


ANALYSIS = PROJECT / "sql" / "03_analysis"


def analysis(conn, name: str) -> list[dict]:
    cur = conn.execute((ANALYSIS / f"{name}.sql").read_text(encoding="utf-8"))
    columns = [c.name for c in cur.description]
    return [dict(zip(columns, row, strict=True)) for row in cur.fetchall()]


@pytest.mark.parametrize(
    "name,columns",
    [
        ("grade_promised_vs_realised", {"grade", "measure", "value"}),
        ("default_timing", {"bucket", "share", "defaulted_loans"}),
        ("default_by_grade_and_term", {"grade", "term", "default_rate", "loans"}),
        ("return_by_vintage", {"vintage", "measure", "value", "loans"}),
        ("return_by_purpose", {"purpose", "net_return", "loans"}),
        (
            "summary",
            {
                "loans",
                "funded_total",
                "net_return",
                "gross_return",
                "default_rate",
                "approx_annualised_net_return",
            },
        ),
        (
            "grade_table",
            {
                "grade",
                "loans",
                "default_rate",
                "avg_rate",
                "promised_return",
                "lost_to_default",
                "forgone_early_payoff",
                "gross_return",
                "net_return",
                "approx_annualised_net_return",
                "avg_months_to_last_payment",
            },
        ),
    ],
)
def test_analysis_returns_rows_with_expected_columns(built, name, columns):
    conn, _ = built
    rows = analysis(conn, name)
    assert rows
    assert set(rows[0]) == columns


PROMISED = "Promised"
REALISED = "Net cash return"


def by_measure(rows: list[dict]) -> dict[str, dict[str, float]]:
    out: dict[str, dict[str, float]] = {}
    for r in rows:
        out.setdefault(r["measure"], {})[r["grade"]] = float(r["value"])
    return out


def test_grade_net_returns_match_profile(built):
    conn, _ = built
    measures = by_measure(analysis(conn, "grade_promised_vs_realised"))
    assert set(measures) == {PROMISED, REALISED}
    net = measures[REALISED]
    assert set(net) == set("ABCDEFG")
    assert net["A"] == pytest.approx(0.0714, abs=0.0005)
    assert net["D"] == pytest.approx(0.1240, abs=0.0005)
    assert net["G"] == pytest.approx(0.1514, abs=0.0005)


def test_promised_return_is_on_the_same_basis_and_above_realised(built):
    conn, _ = built
    measures = by_measure(analysis(conn, "grade_promised_vs_realised"))
    promised, realised = measures[PROMISED], measures[REALISED]
    # defaults and early repayment can only take away from what was scheduled
    assert all(promised[g] > realised[g] for g in "ABCDEFG")
    # riskier grades are priced higher, so more is promised
    values = [promised[g] for g in "ABCDEFG"]
    assert values == sorted(values)
    # sanity: a 36-month loan at ~7% scheduled-pays about 11% over its life, never ~7% or ~40%
    assert 0.08 < promised["A"] < 0.20


def test_checks_fail_when_scheduled_payments_do_not_cover_principal(built):
    conn, schema = built
    checks_module = load_project_module("checks")
    with conn.transaction(force_rollback=True):
        conn.execute(
            "UPDATE fct_loans SET installment = 0 "
            "WHERE loan_id = (SELECT min(loan_id) FROM fct_loans)"
        )
        failures = checks_module.run(conn, schema).failures
    assert any("scheduled payments" in f for f in failures)


def test_summary_is_one_row_with_known_totals(built):
    conn, _ = built
    (row,) = analysis(conn, "summary")
    # 27,003 loans minus the 3,415 60-month loans issued after March 2011 (see AGENTS.md)
    assert row["loans"] == 23588
    assert float(row["net_return"]) == pytest.approx(0.1010, abs=0.0005)
    assert float(row["default_rate"]) == pytest.approx(0.1257, abs=0.0005)
    assert float(row["gross_return"]) > float(row["net_return"])
    # a rough rate: below the whole-life return because loans run over a year, and positive
    assert 0.0 < float(row["approx_annualised_net_return"]) < float(row["net_return"])


def test_default_timing_shares_sum_to_one_and_cover_all_defaults(built):
    conn, _ = built
    rows = analysis(conn, "default_timing")
    assert sum(float(r["share"]) for r in rows) == pytest.approx(1.0, abs=0.001)
    expected = scalar(conn, "SELECT count(*) FROM fct_loans WHERE defaulted AND is_complete_cohort")
    assert sum(r["defaulted_loans"] for r in rows) == expected
    assert expected < 3977  # the cut-off cohorts' defaults are left out too


def test_vintage_output_has_enough_loans(built):
    conn, _ = built
    rows = analysis(conn, "return_by_vintage")
    # labels must not look numeric to the chart library (it would warn and treat them as numbers)
    assert {r["vintage"] for r in rows} == {
        "2007-2008 loans",
        "2009 loans",
        "2010 loans",
        "2011 loans",
    }
    assert all(r["loans"] >= 1000 for r in rows)
    # 36-month loans only: every 36-month loan has finished by the time the file was cut, while
    # late-2011 60-month loans have not, so only 36-month loans compare cleanly across years
    loans = {r["vintage"]: r["loans"] for r in rows if r["measure"] == "Default rate"}
    assert loans == {
        "2007-2008 loans": 1276,
        "2009 loans": 3283,
        "2010 loans": 5902,
        "2011 loans": 9921,
    }


def test_purpose_output_min_loans_and_sorted(built):
    conn, _ = built
    rows = analysis(conn, "return_by_purpose")
    assert all(r["loans"] >= 300 for r in rows)
    returns = [float(r["net_return"]) for r in rows]
    assert returns == sorted(returns, reverse=True)
    assert all("_" not in r["purpose"] for r in rows)


def test_default_by_grade_and_term_uses_one_window_and_big_cells(built):
    conn, _ = built
    rows = analysis(conn, "default_by_grade_and_term")
    assert {r["term"] for r in rows} == {"36 months", "60 months"}
    # cells under 100 loans are left out (grade G at 36 months has 21 loans)
    assert all(r["loans"] >= 100 for r in rows)
    # both terms use the same issue window (2010-01 .. 2011-03): 60-month loans issued later
    # are cut off by the end of the file, and 60-month loans exist from 2010 only
    expected = scalar(
        conn,
        "SELECT count(*) FROM (SELECT 1 FROM fct_loans "
        "WHERE issue_month BETWEEN DATE '2010-01-01' AND DATE '2011-03-31' "
        "GROUP BY grade, term_months HAVING count(*) >= 100) c",
    )
    assert len(rows) == expected
    in_window = scalar(
        conn,
        "SELECT count(*) FROM fct_loans "
        "WHERE issue_month BETWEEN DATE '2010-01-01' AND DATE '2011-03-31'",
    )
    assert sum(r["loans"] for r in rows) <= in_window


def test_incomplete_60_month_cohorts_are_flagged(built):
    conn, _ = built
    assert scalar(conn, "SELECT count(*) FROM fct_loans WHERE NOT is_complete_cohort") == 3415
    # only 60-month loans issued after March 2011 are flagged; every 36-month loan is complete
    wrongly_flagged = scalar(
        conn,
        "SELECT count(*) FROM fct_loans WHERE NOT is_complete_cohort "
        "AND (term_months <> 60 OR issue_month <= DATE '2011-03-31')",
    )
    assert wrongly_flagged == 0
    wrongly_kept = scalar(
        conn,
        "SELECT count(*) FROM fct_loans WHERE is_complete_cohort "
        "AND term_months = 60 AND issue_month > DATE '2011-03-31'",
    )
    assert wrongly_kept == 0


def test_grade_table_splits_the_gap_into_default_and_early_payoff(built):
    conn, _ = built
    for r in analysis(conn, "grade_table"):
        gap = float(r["promised_return"]) - float(r["net_return"])
        parts = float(r["lost_to_default"]) + float(r["forgone_early_payoff"])
        assert parts == pytest.approx(gap, abs=0.0002), r["grade"]
        assert float(r["lost_to_default"]) > 0
        assert float(r["forgone_early_payoff"]) > 0


def test_checks_fail_when_net_cash_is_corrupted_in_the_mart(built):
    conn, schema = built
    checks_module = load_project_module("checks")
    with conn.transaction(force_rollback=True):
        conn.execute(
            "UPDATE fct_loans SET net_cash = net_cash + 100 "
            "WHERE loan_id = (SELECT min(loan_id) FROM fct_loans)"
        )
        failures = checks_module.run(conn, schema).failures
    assert any("net cash" in f for f in failures)


def test_checks_fail_on_malformed_raw_text(built):
    conn, schema = built
    checks_module = load_project_module("checks")
    for column, bad in (("issue_d", "Jul-10xyz"), ("int_rate", "1323"), ("term", "36 mths")):
        with conn.transaction(force_rollback=True):
            conn.execute(
                f"UPDATE raw_loans SET {column} = %s WHERE id = (SELECT min(id) FROM raw_loans)",
                (bad,),
            )
            failures = checks_module.run(conn, schema).failures
        assert any("raw text formats" in f for f in failures), column


def test_checks_fail_when_cash_far_exceeds_scheduled_payments(built):
    conn, schema = built
    checks_module = load_project_module("checks")
    with conn.transaction(force_rollback=True):
        conn.execute(
            "UPDATE fct_loans SET cash_received = installment * term_months * 1.5 "
            "WHERE loan_id = (SELECT min(loan_id) FROM fct_loans)"
        )
        failures = checks_module.run(conn, schema).failures
    assert any("exceeds" in f and "scheduled payments" in f for f in failures)


def test_checks_fail_when_interest_rate_is_out_of_range(built):
    conn, schema = built
    checks_module = load_project_module("checks")
    with conn.transaction(force_rollback=True):
        conn.execute(
            "UPDATE fct_loans SET int_rate = 13.23 "
            "WHERE loan_id = (SELECT min(loan_id) FROM fct_loans)"
        )
        failures = checks_module.run(conn, schema).failures
    assert any("interest rate" in f for f in failures)


def test_running_the_sql_twice_gives_the_same_tables(built):
    conn, schema = built
    query = "SELECT count(*), sum(net_cash), sum(funded_amnt) FROM fct_loans"
    before = conn.execute(query).fetchone()
    load_project_module("load").load(conn, schema, RAW)
    for stage in ("01_staging", "02_marts"):
        for path in db.sql_files(PROJECT / "sql" / stage):
            db.run_sql_file(conn, schema, path)
    db.set_search_path(conn, schema)
    assert conn.execute(query).fetchone() == before
    assert scalar(conn, "SELECT count(*) FROM raw_loans") == 27003


def test_staging_casts_odd_text_forms_and_fails_loudly_on_garbage():
    schema = f"test_lcstg_{uuid.uuid4().hex[:8]}"
    cols = (
        "id grade purpose term int_rate issue_d loan_status loan_amnt funded_amnt installment "
        "out_prncp total_pymnt total_rec_prncp total_rec_int total_rec_late_fee recoveries "
        "collection_recovery_fee last_pymnt_d"
    ).split()
    good = [
        "1", "C", "car", " 36 months", "13.23%", "Jul-10", "0", "10000", "9000", "338.05",
        "0", "12000.5", "9000", "3000.5", "0", "0", "0", "Sep-12",
    ]  # fmt: skip
    never_paid = list(good)
    never_paid[0], never_paid[6], never_paid[-1] = "2", "1", None
    with db.connect() as conn:
        db.create_schema(conn, schema)
        try:
            db.set_search_path(conn, schema)
            conn.execute("CREATE TABLE raw_loans (" + ", ".join(f"{c} text" for c in cols) + ")")
            marks = ", ".join(["%s"] * len(cols))
            conn.execute(f"INSERT INTO raw_loans VALUES ({marks})", good)
            conn.execute(f"INSERT INTO raw_loans VALUES ({marks})", never_paid)
            stg = PROJECT / "sql" / "01_staging" / "01_stg_loans.sql"
            db.run_sql_file(conn, schema, stg)
            rows = conn.execute(
                "SELECT loan_id, term_text, int_rate, issue_month, last_pymnt_d FROM stg_loans "
                "ORDER BY loan_id"
            ).fetchall()
            assert rows[0][1] == "36 months"
            assert float(rows[0][2]) == pytest.approx(0.1323)
            assert str(rows[0][3]) == "2010-07-01"
            assert str(rows[0][4]) == "2012-09-01"
            assert rows[1][4] is None  # no payment recorded stays NULL and the row is kept

            conn.execute("UPDATE raw_loans SET int_rate = 'abc%' WHERE id = '1'")
            with pytest.raises(Exception, match="invalid input syntax"):
                db.run_sql_file(conn, schema, stg)
        finally:
            db.drop_schema(conn, schema)

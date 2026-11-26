"""Quality gate for the LendingClub project. Any failure stops the export."""

from __future__ import annotations

import psycopg

from shared.quality import Checks

EXCLUDED = ("desc", "title", "emp_title", "url", "member_id", "zip_code")
GRADES = "('A','B','C','D','E','F','G')"


def _scalar(conn: psycopg.Connection, query: str):
    return conn.execute(query).fetchone()[0]  # type: ignore[arg-type]


def run(conn: psycopg.Connection, schema: str) -> Checks:
    checks = Checks(conn, schema)
    q = f'"{schema}"'

    def rule(name: str, violating_rows_query: str, what: str = "row(s) break the rule") -> None:
        """A check passes when the query (which counts violating rows) returns 0."""
        n = int(_scalar(conn, violating_rows_query))
        checks.custom(name, [f"{n} {what}"] if n else [])

    # Row count against the file as downloaded.
    checks.row_count("raw_loans", minimum=27003, maximum=27003)

    # Keys and required fields.
    checks.unique("fct_loans", "loan_id")
    for column in (
        "loan_id",
        "grade",
        "term_months",
        "issue_month",
        "funded_amnt",
        "defaulted",
        "net_cash",
    ):
        checks.not_null("fct_loans", column)

    # Domains.
    rule(
        "grade is A-G",
        f"SELECT count(*) FROM {q}.fct_loans WHERE grade NOT IN {GRADES} OR grade IS NULL",
    )
    rule(
        "term is 36 or 60 months",
        f"SELECT count(*) FROM {q}.fct_loans WHERE term_months NOT IN (36, 60)",
    )
    rule(
        "issue dates inside 2007-06..2011-12",
        f"SELECT count(*) FROM {q}.fct_loans "
        "WHERE issue_month < DATE '2007-06-01' OR issue_month > DATE '2011-12-31'",
    )
    rule("funded amount is positive", f"SELECT count(*) FROM {q}.fct_loans WHERE funded_amnt <= 0")

    # Every loan is finished, so there is no still-running loan biasing the returns.
    rule(
        "every loan is finished (no outstanding principal)",
        f"SELECT count(*) FROM {q}.stg_loans WHERE out_prncp <> 0",
    )

    # The scheduled payments of every loan must at least cover its principal (installment > 0).
    rule(
        "scheduled payments cover principal",
        f"SELECT count(*) FROM {q}.fct_loans WHERE installment * term_months < funded_amnt",
        "loan(s) whose scheduled payments are below the amount funded",
    )

    # Reconciliation 1: cash received = principal + interest + late fees + recoveries, per loan.
    rule(
        "cash received reconciles",
        f"SELECT count(*) FROM {q}.stg_loans WHERE abs(total_pymnt - (total_rec_prncp "
        "+ total_rec_int + total_rec_late_fee + recoveries)) > 0.01",
        "loan(s) where total_pymnt differs from its parts by more than 0.01",
    )

    # Reconciliation 2: the collection fee is paid out of recoveries, so it never exceeds them;
    # the totals also match what the profiling of the file found.
    rule(
        "fee never exceeds recoveries",
        f"SELECT count(*) FROM {q}.stg_loans WHERE collection_recovery_fee > recoveries + 0.005",
    )
    fee, recoveries = (
        float(v)
        for v in conn.execute(  # type: ignore[union-attr]
            f"SELECT sum(collection_recovery_fee), sum(recoveries) FROM {q}.stg_loans"
        ).fetchone()
    )
    totals_ok = abs(fee - 331841) <= 1 and abs(recoveries - 2604177) <= 1
    checks.custom(
        "fee and recoveries totals match profiling",
        [] if totals_ok else [f"fee {fee:,.0f}, recoveries {recoveries:,.0f}"],
    )

    # Raw text is in the shape the casts expect (to_date and numeric casts would otherwise be
    # lax about trailing junk, or silently misread a rate without its % sign).
    date_form = "'^[A-Z][a-z]{2}-[0-9]{2}$'"
    rule(
        "raw text formats as expected (term, rate, dates)",
        f"SELECT count(*) FROM {q}.raw_loans WHERE term !~ '^ ?(36|60) months$' "
        f"OR int_rate !~ '^[0-9]+(\\.[0-9]+)?%$' OR issue_d !~ {date_form} "
        f"OR (last_pymnt_d IS NOT NULL AND last_pymnt_d !~ {date_form})",
    )

    # The headline column is the staged cash minus the fee, loan by loan.
    rule(
        "net cash matches staged cash minus the collection fee",
        f"SELECT count(*) FROM {q}.fct_loans f JOIN {q}.stg_loans s USING (loan_id) "
        "WHERE abs(f.net_cash - (s.total_pymnt - s.collection_recovery_fee)) > 0.005",
        "loan(s) where net_cash differs",
    )

    # The mart holds the same cash as staging.
    diff = _scalar(
        conn,
        f"SELECT (SELECT sum(total_pymnt) FROM {q}.stg_loans) "
        f"- (SELECT sum(cash_received) FROM {q}.fct_loans)",
    )
    checks.custom("mart cash = staged cash", [f"differ by {diff}"] if diff else [])

    # Plausibility.
    share = float(_scalar(conn, f"SELECT avg(defaulted::int) FROM {q}.fct_loans"))
    checks.custom(
        "default share plausible (14%-15.5%)",
        [] if 0.14 <= share <= 0.155 else [f"{share:.2%}"],
    )
    rule(
        "cash received never exceeds 1.25x scheduled payments",
        f"SELECT count(*) FROM {q}.fct_loans "
        "WHERE cash_received > installment * term_months * 1.25",
        "loan(s) over the bound",
    )
    rule(
        "interest rate between 3% and 30%",
        f"SELECT count(*) FROM {q}.fct_loans WHERE int_rate NOT BETWEEN 0.03 AND 0.30",
    )

    # Privacy: free-text / identifying columns must not exist anywhere in the schema.
    names = ", ".join(f"'{c}'" for c in EXCLUDED)
    rule(
        "identifying columns absent from schema",
        "SELECT count(*) FROM information_schema.columns "
        f"WHERE table_schema = '{schema}' AND column_name IN ({names})",
        "excluded column(s) found",
    )
    return checks

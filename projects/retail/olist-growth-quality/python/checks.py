"""Quality gate for the Olist project. Any failure stops the export."""

from __future__ import annotations

import psycopg

from shared.quality import Checks


def _scalar(conn: psycopg.Connection, query: str):
    return conn.execute(query).fetchone()[0]  # type: ignore[arg-type]


def run(conn: psycopg.Connection, schema: str) -> Checks:
    checks = Checks(conn, schema)

    # Row counts against the published dataset description.
    checks.row_count("raw_orders", minimum=99441, maximum=99441)
    checks.row_count("raw_order_items", minimum=112650, maximum=112650)
    checks.row_count("raw_customers", minimum=99441, maximum=99441)

    # Keys.
    checks.unique("fct_orders", "order_id")
    checks.unique("stg_reviews", "order_id")
    checks.unique("fct_customers", "customer_unique_id")
    checks.unique("fct_order_items", "order_id", "item_seq")

    # Required fields.
    for column in ("purchased_at", "order_month", "customer_unique_id", "order_value"):
        checks.not_null("fct_orders", column)

    # The sales window must stay inside the complete months of the dataset.
    n = _scalar(
        conn,
        f'SELECT count(*) FROM "{schema}".fct_orders WHERE is_sale AND '
        "(purchased_at < DATE '2017-01-01' OR purchased_at >= DATE '2018-09-01')",
    )
    checks.custom("sales inside window", [f"{n} sale(s) outside 2017-01..2018-08"] if n else [])

    # Reconciliation 1: every item line's value is counted exactly once in the order totals.
    diff = _scalar(
        conn,
        f'SELECT (SELECT sum(item_value) FROM "{schema}".fct_order_items) - '
        f'(SELECT sum(order_value) FROM "{schema}".fct_orders)',
    )
    checks.custom("order totals = item lines", [f"differ by {diff}"] if diff else [])

    # Reconciliation 2: item+freight versus customer payments should agree within 2%
    # (the gap is instalment interest and rounding; documented in the case study).
    gap = _scalar(
        conn,
        f'SELECT abs(1 - (SELECT sum(item_value) FROM "{schema}".fct_order_items) / '
        f'(SELECT sum(payment_value) FROM "{schema}".stg_order_payments))',
    )
    checks.custom(
        "items+freight within 2% of payments", [f"gap {float(gap):.1%}"] if gap > 0.02 else []
    )

    # A customer's sale order numbers run 1..n without gaps, and only sales are numbered.
    bad = _scalar(
        conn,
        f'SELECT count(*) FROM (SELECT customer_unique_id FROM "{schema}".fct_orders '
        "WHERE is_sale GROUP BY 1 HAVING max(customer_order_seq) <> count(*) "
        "OR min(customer_order_seq) <> 1) x",
    )
    checks.custom("customer order sequence", [f"{bad} customer(s) with gaps"] if bad else [])

    # Every customer in the customer table has at least one sale.
    empty = _scalar(conn, f'SELECT count(*) FROM "{schema}".fct_customers WHERE sale_orders < 1')
    checks.custom("customers have >=1 sale", [f"{empty} without a sale"] if empty else [])
    return checks

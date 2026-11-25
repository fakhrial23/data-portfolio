"""Quality gate run after the marts are built; any failure stops the export.

Return a shared.quality.Checks. The number of checks that ran is shown on the website's
"evidence" panel, so every check you add is visible proof of care. Typical checks: unique
keys, no NULL in required columns, dates inside the dataset period, and totals that reconcile
with the source (use checks.custom for those, passing a list of failure messages).
"""

from __future__ import annotations

import psycopg

from shared.quality import Checks


def run(conn: psycopg.Connection, schema: str) -> Checks:
    checks = Checks(conn, schema)
    # checks.unique("fct_orders", "order_id")
    # checks.not_null("fct_orders", "order_date")
    # checks.row_count("fct_orders", minimum=1)
    return checks

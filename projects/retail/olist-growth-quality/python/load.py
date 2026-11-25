"""Load the Olist CSV files into the project schema as raw text.

I/O only: typing, de-duplication and business rules live in sql/01_staging so they stay visible.
The geolocation file (1M rows, ZIP-code coordinates) is not needed for this question, so it is
skipped. Download: https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce (unzip into
data/raw/).
"""

from __future__ import annotations

from pathlib import Path

import psycopg

from shared.db import load_csv_as_text

FILES = {
    "raw_customers": "olist_customers_dataset.csv",
    "raw_orders": "olist_orders_dataset.csv",
    "raw_order_items": "olist_order_items_dataset.csv",
    "raw_order_payments": "olist_order_payments_dataset.csv",
    "raw_order_reviews": "olist_order_reviews_dataset.csv",
    "raw_products": "olist_products_dataset.csv",
    "raw_sellers": "olist_sellers_dataset.csv",
    "raw_category_translation": "product_category_name_translation.csv",
}


def load(conn: psycopg.Connection, schema: str, raw_dir: Path) -> None:
    missing = [name for name in FILES.values() if not (raw_dir / name).is_file()]
    if missing:
        raise FileNotFoundError(
            f"Missing in {raw_dir}: {', '.join(missing)}. Download the Olist dataset from Kaggle "
            "(see the docstring of this file) and unzip it there."
        )
    for table, filename in FILES.items():
        rows = load_csv_as_text(conn, schema, table, raw_dir / filename)
        print(f"   {table}: {rows:,} rows")

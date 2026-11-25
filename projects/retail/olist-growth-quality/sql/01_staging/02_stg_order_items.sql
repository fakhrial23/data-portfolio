-- One row per item line. order value = price + freight (decision: items + freight, not payments).
DROP TABLE IF EXISTS stg_order_items CASCADE;
CREATE TABLE stg_order_items AS
SELECT
    order_id,
    order_item_id::int            AS item_seq,
    product_id,
    seller_id,
    price::numeric(12, 2)         AS price,
    freight_value::numeric(12, 2) AS freight_value
FROM raw_order_items;

-- Kept only to reconcile against item value in the quality checks.
DROP TABLE IF EXISTS stg_order_payments CASCADE;
CREATE TABLE stg_order_payments AS
SELECT
    order_id,
    payment_type,
    payment_value::numeric(12, 2) AS payment_value
FROM raw_order_payments;

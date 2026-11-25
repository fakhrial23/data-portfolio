-- One row per order, typed. Nothing is dropped here; the rules that decide what counts as a sale
-- live in 02_marts/02_fct_orders.sql so they are in one place.
DROP TABLE IF EXISTS stg_orders CASCADE;
CREATE TABLE stg_orders AS
SELECT
    order_id,
    customer_id,
    order_status,
    order_purchase_timestamp::timestamp          AS purchased_at,
    order_approved_at::timestamp                 AS approved_at,
    order_delivered_carrier_date::timestamp      AS shipped_at,
    order_delivered_customer_date::timestamp     AS delivered_at,
    order_estimated_delivery_date::timestamp     AS estimated_delivery_at
FROM raw_orders;

DROP TABLE IF EXISTS stg_customers CASCADE;
CREATE TABLE stg_customers AS
SELECT
    customer_id,                -- one per order (Olist issues a new id for every order)
    customer_unique_id,         -- the real person; use this to count repeat buyers
    customer_state
FROM raw_customers;

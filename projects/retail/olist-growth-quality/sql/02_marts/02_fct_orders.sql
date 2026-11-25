-- Grain: one row per order. This table carries every rule that decides what counts.
--
--   is_sale        = has at least one item, status is not canceled/unavailable, and the purchase
--                    falls in the complete months of the dataset (2017-01 to 2018-08).
--                    2016 has ~330 orders and Sep-Oct 2018 has 20 (the extract is cut off).
--   order_value    = sum(price + freight) of the order's items (BRL).
--   is_late        = delivered after the estimated date. Only for delivered orders that have a
--                    delivery date (8 'delivered' orders do not, and are left out of lateness).
--   is_first_order = the customer's earliest sale (customer = customer_unique_id).
DROP TABLE IF EXISTS fct_orders CASCADE;
CREATE TABLE fct_orders AS
WITH item_totals AS (
    SELECT order_id, sum(item_value) AS order_value, count(*) AS item_count
    FROM fct_order_items
    GROUP BY order_id
),
base AS (
    SELECT
        o.order_id,
        c.customer_unique_id,
        c.customer_state,
        o.order_status,
        o.purchased_at,
        date_trunc('month', o.purchased_at)::date AS order_month,
        o.delivered_at,
        o.estimated_delivery_at,
        COALESCE(t.order_value, 0)                AS order_value,
        COALESCE(t.item_count, 0)                 AS item_count,
        (t.order_id IS NOT NULL
            AND o.order_status NOT IN ('canceled', 'unavailable')
            AND o.purchased_at >= DATE '2017-01-01'
            AND o.purchased_at <  DATE '2018-09-01') AS is_sale
    FROM stg_orders o
    JOIN stg_customers c USING (customer_id)
    LEFT JOIN item_totals t USING (order_id)
)
SELECT
    b.*,
    (b.order_status = 'delivered' AND b.delivered_at IS NOT NULL)               AS is_delivered,
    CASE WHEN b.order_status = 'delivered' AND b.delivered_at IS NOT NULL
         THEN b.delivered_at > b.estimated_delivery_at END                      AS is_late,
    CASE WHEN b.order_status = 'delivered' AND b.delivered_at IS NOT NULL
         THEN extract(epoch FROM b.delivered_at - b.estimated_delivery_at) / 86400.0 END
                                                                                 AS days_vs_estimate,
    r.review_score,
    CASE WHEN b.is_sale THEN
        row_number() OVER (PARTITION BY b.customer_unique_id, b.is_sale
                           ORDER BY b.purchased_at, b.order_id) END             AS customer_order_seq
FROM base b
LEFT JOIN stg_reviews r USING (order_id);

ALTER TABLE fct_orders ADD COLUMN is_first_order boolean;
UPDATE fct_orders SET is_first_order = (customer_order_seq = 1) WHERE is_sale;

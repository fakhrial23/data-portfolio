-- Grain: one row per customer (customer_unique_id) that has at least one sale.
--
--   repeated_90d   = placed a second sale within 90 days of the first.
--   observable_90d = the first sale is at least 90 days before the last sale in the data, so the
--                    90-day window is fully observed. Repeat rates are only computed on these rows;
--                    otherwise late cohorts would look worse just because we did not watch them long.
DROP TABLE IF EXISTS fct_customers CASCADE;
CREATE TABLE fct_customers AS
WITH data_end AS (
    SELECT max(purchased_at) AS last_purchase FROM fct_orders WHERE is_sale
),
firsts AS (
    SELECT customer_unique_id, order_id AS first_order_id, order_month AS first_month,
           purchased_at AS first_purchased_at, is_late AS first_is_late,
           review_score AS first_review_score
    FROM fct_orders
    WHERE is_sale AND is_first_order
),
seconds AS (
    SELECT customer_unique_id, purchased_at AS second_purchased_at
    FROM fct_orders
    WHERE is_sale AND customer_order_seq = 2
),
totals AS (
    SELECT customer_unique_id, count(*) AS sale_orders, sum(order_value) AS lifetime_value
    FROM fct_orders
    WHERE is_sale
    GROUP BY customer_unique_id
)
SELECT
    f.*,
    s.second_purchased_at,
    t.sale_orders,
    t.lifetime_value,
    (t.sale_orders >= 2)                                                 AS is_repeat_customer,
    COALESCE(s.second_purchased_at <= f.first_purchased_at + interval '90 days', false)
                                                                         AS repeated_90d,
    (f.first_purchased_at <= d.last_purchase - interval '90 days')       AS observable_90d
FROM firsts f
JOIN totals t USING (customer_unique_id)
LEFT JOIN seconds s USING (customer_unique_id)
CROSS JOIN data_end d;

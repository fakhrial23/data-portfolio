-- One row of headline numbers (feeds the KPI strip).
SELECT
    (SELECT round(avg(is_repeat_customer::int)::numeric, 4) FROM fct_customers)
        AS repeat_customer_rate,
    (SELECT round((sum(order_value) FILTER (WHERE NOT is_first_order) / sum(order_value))::numeric, 4)
       FROM fct_orders WHERE is_sale)
        AS returning_revenue_share,
    (SELECT round(avg(is_late::int)::numeric, 4)
       FROM fct_orders WHERE is_sale AND is_delivered)
        AS late_rate,
    (SELECT round(sum(order_value), 0) FROM fct_orders WHERE is_sale)
        AS revenue;

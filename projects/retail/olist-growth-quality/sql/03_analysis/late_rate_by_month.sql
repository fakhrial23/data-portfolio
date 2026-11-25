-- Share of delivered orders that arrived after the promised date, by purchase month.
SELECT
    to_char(order_month, 'YYYY-MM-DD')      AS month,
    round(avg(is_late::int)::numeric, 4)    AS late_rate,
    count(*)                                AS delivered_orders
FROM fct_orders
WHERE is_sale AND is_delivered
GROUP BY order_month
ORDER BY order_month;

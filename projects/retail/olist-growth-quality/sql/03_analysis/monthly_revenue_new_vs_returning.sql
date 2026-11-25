-- Monthly revenue split by whether the order is the customer's first sale or a later one.
SELECT
    to_char(order_month, 'YYYY-MM-DD')                                            AS month,
    CASE WHEN is_first_order THEN 'New customers' ELSE 'Returning customers' END  AS segment,
    round(sum(order_value), 0)                                                    AS revenue
FROM fct_orders
WHERE is_sale
GROUP BY order_month, is_first_order
ORDER BY order_month, is_first_order DESC;

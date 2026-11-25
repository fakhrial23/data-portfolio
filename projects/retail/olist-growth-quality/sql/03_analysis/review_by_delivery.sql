-- Share of 1-2 star reviews by how late the order arrived versus the promised date.
-- bucket_order only fixes the left-to-right order of the bars; the website reads rows in order.
SELECT
    bucket,
    round(avg((review_score <= 2)::int)::numeric, 4) AS low_review_share,
    count(*)                                         AS orders
FROM (
    SELECT review_score,
           CASE WHEN days_vs_estimate <= 0 THEN 'On time or early'
                WHEN days_vs_estimate <= 3 THEN '1-3 days late'
                WHEN days_vs_estimate <= 7 THEN '4-7 days late'
                ELSE '8+ days late' END AS bucket,
           CASE WHEN days_vs_estimate <= 0 THEN 1
                WHEN days_vs_estimate <= 3 THEN 2
                WHEN days_vs_estimate <= 7 THEN 3
                ELSE 4 END AS bucket_order
    FROM fct_orders
    WHERE is_sale AND is_delivered AND review_score IS NOT NULL
) d
GROUP BY bucket, bucket_order
ORDER BY bucket_order;

-- Share of each month's new customers who bought again within 90 days (fully observed cohorts).
SELECT
    to_char(first_month, 'YYYY-MM-DD')            AS cohort_month,
    round(avg(repeated_90d::int)::numeric, 4)     AS repeat_rate_90d,
    count(*)                                      AS customers
FROM fct_customers
WHERE observable_90d
GROUP BY first_month
ORDER BY first_month;

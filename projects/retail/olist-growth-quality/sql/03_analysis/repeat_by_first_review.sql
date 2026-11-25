-- Does a bad first experience change who comes back?
-- Repeat rate (90 days) by the review score left on the customer's first order.
SELECT
    first_review_score::text
        || CASE WHEN first_review_score = 1 THEN ' star' ELSE ' stars' END  AS first_review,
    round(avg(repeated_90d::int)::numeric, 4)                               AS repeat_rate_90d,
    count(*)                                                                AS customers
FROM fct_customers
WHERE observable_90d AND first_review_score IS NOT NULL
GROUP BY first_review_score
ORDER BY first_review_score;

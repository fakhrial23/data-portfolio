-- Raw reviews have 814 repeated review_ids and 551 orders with more than one review.
-- Rule: keep ONE review per order, the most recently answered (ties: latest creation, then id).
DROP TABLE IF EXISTS stg_reviews CASCADE;
CREATE TABLE stg_reviews AS
SELECT order_id, review_id, review_score, reviewed_at
FROM (
    SELECT
        order_id,
        review_id,
        review_score::int                        AS review_score,
        review_answer_timestamp::timestamp       AS reviewed_at,
        row_number() OVER (
            PARTITION BY order_id
            ORDER BY review_answer_timestamp::timestamp DESC,
                     review_creation_date::timestamp DESC,
                     review_id DESC
        ) AS rn
    FROM raw_order_reviews
) ranked
WHERE rn = 1;

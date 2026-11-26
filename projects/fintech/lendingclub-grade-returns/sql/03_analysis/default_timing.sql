-- When defaulted loans stopped paying: months from issue to the last payment received.
-- sort_order only fixes the left-to-right order of the bars.
SELECT bucket,
       round(count(*)::numeric / sum(count(*)) OVER (), 4) AS share,
       count(*)                                           AS defaulted_loans
FROM (
    SELECT CASE WHEN months_to_last_payment IS NULL THEN 'Never paid'
                WHEN months_to_last_payment <= 3  THEN '0-3 months'
                WHEN months_to_last_payment <= 6  THEN '4-6 months'
                WHEN months_to_last_payment <= 12 THEN '7-12 months'
                ELSE '13+ months' END AS bucket,
           CASE WHEN months_to_last_payment IS NULL THEN 5
                WHEN months_to_last_payment <= 3  THEN 1
                WHEN months_to_last_payment <= 6  THEN 2
                WHEN months_to_last_payment <= 12 THEN 3
                ELSE 4 END AS sort_order
    FROM fct_loans WHERE defaulted AND is_complete_cohort
) d
GROUP BY bucket, sort_order
ORDER BY sort_order;

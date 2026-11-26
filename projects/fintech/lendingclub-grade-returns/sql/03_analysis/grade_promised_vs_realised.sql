-- Per grade, on the same basis (over the whole life of the loan, simple, not annualised):
--   Promised  = scheduled payments (monthly installment x term) over funded amount, minus 1.
--               What the lender would earn if every loan were repaid exactly as scheduled.
--   Net cash return = cash really received minus collection fees, over funded amount, minus 1.
-- The gap between the two is what defaults and early repayment took away.
SELECT grade, 'Promised' AS measure,
       round(sum(installment * term_months) / sum(funded_amnt) - 1, 4) AS value
FROM fct_loans WHERE is_complete_cohort GROUP BY grade
UNION ALL
SELECT grade, 'Net cash return',
       round(sum(net_cash) / sum(funded_amnt) - 1, 4)
FROM fct_loans WHERE is_complete_cohort GROUP BY grade
ORDER BY grade, measure DESC;

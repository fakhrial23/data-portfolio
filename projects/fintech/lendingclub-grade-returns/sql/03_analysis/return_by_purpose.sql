-- Net cash return by loan purpose; purposes under 300 loans are left out (too few to read).
SELECT replace(purpose, '_', ' ')                          AS purpose,
       round(sum(net_cash) / sum(funded_amnt) - 1, 4)      AS net_return,
       count(*)                                            AS loans
FROM fct_loans
WHERE is_complete_cohort
GROUP BY purpose
HAVING count(*) >= 300
ORDER BY net_return DESC;

-- Per-grade table for the case study (not charted).
-- promised - net = lost_to_default + forgone_early_payoff: the part of the promise lost on
-- loans that were charged off, and the interest not paid because loans were repaid early.
SELECT grade,
       count(*)                                                AS loans,
       round(avg(defaulted::int), 4)                           AS default_rate,
       round(sum(int_rate * funded_amnt) / sum(funded_amnt), 4) AS avg_rate,
       round(sum(installment * term_months) / sum(funded_amnt) - 1, 4) AS promised_return,
       round(sum(installment * term_months - net_cash) FILTER (WHERE defaulted)
             / sum(funded_amnt), 4)                           AS lost_to_default,
       round(sum(installment * term_months - net_cash) FILTER (WHERE NOT defaulted)
             / sum(funded_amnt), 4)                           AS forgone_early_payoff,
       round(sum(cash_received) / sum(funded_amnt) - 1, 4)     AS gross_return,
       round(sum(net_cash) / sum(funded_amnt) - 1, 4)          AS net_return,
       round((sum(net_cash) / sum(funded_amnt) - 1)
             / (sum(months_to_last_payment * funded_amnt)
                / sum(funded_amnt) FILTER (WHERE months_to_last_payment IS NOT NULL) / 12), 4)
                                                                AS approx_annualised_net_return,
       round(sum(months_to_last_payment * funded_amnt)
             / sum(funded_amnt) FILTER (WHERE months_to_last_payment IS NOT NULL), 1)
                                                                AS avg_months_to_last_payment
FROM fct_loans
WHERE is_complete_cohort
GROUP BY grade
ORDER BY grade;

-- One row for the KPI strip. approx_annualised_net_return = net return divided by the
-- funded-weighted average years from issue to last payment (loans never paid are excluded from
-- the average). An approximation: there are no payment dates, so no true annualised return.
SELECT count(*)                                                        AS loans,
       sum(funded_amnt)                                                AS funded_total,
       round(sum(net_cash) / sum(funded_amnt) - 1, 4)                  AS net_return,
       round(sum(cash_received) / sum(funded_amnt) - 1, 4)             AS gross_return,
       round(avg(defaulted::int), 4)                                   AS default_rate,
       round((sum(net_cash) / sum(funded_amnt) - 1)
             / (sum(months_to_last_payment * funded_amnt)
                / sum(funded_amnt) FILTER (WHERE months_to_last_payment IS NOT NULL) / 12), 4)
                                                                       AS approx_annualised_net_return
FROM fct_loans
WHERE is_complete_cohort;

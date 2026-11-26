-- 36-month loans only, by issue year. Every 36-month loan has finished by the time the file was
-- cut, while 60-month loans issued after March 2011 have not, so 36-month loans are the only
-- ones that compare cleanly across all years. (2007 and 2008 are merged: only 185 loans in 2007.)
-- (The ' loans' suffix keeps the chart library from reading '2009' as a number.)
SELECT vintage || ' loans' AS vintage, 'Net cash return' AS measure,
       round(sum(net_cash) / sum(funded_amnt) - 1, 4) AS value, count(*) AS loans
FROM fct_loans WHERE term_months = 36 GROUP BY vintage
UNION ALL
SELECT vintage || ' loans', 'Default rate', round(avg(defaulted::int), 4), count(*)
FROM fct_loans WHERE term_months = 36 GROUP BY vintage
ORDER BY 1, measure DESC;

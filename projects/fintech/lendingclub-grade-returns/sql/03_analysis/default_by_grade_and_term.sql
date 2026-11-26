-- Default rate by grade for 36- vs 60-month loans, loans issued January 2010 to March 2011 only:
-- 60-month loans exist from 2010, and those issued after March 2011 are cut off by the end of the
-- file (see fct_loans.is_complete_cohort). Whole-life returns are not used to compare terms:
-- a longer loan has more time to earn, so its simple return looks better without being better.
-- Cells under 100 loans are left out (e.g. grade G at 36 months has 21 loans).
SELECT grade, term_months || ' months' AS term,
       round(avg(defaulted::int), 4) AS default_rate,
       count(*)                      AS loans
FROM fct_loans
WHERE issue_month BETWEEN DATE '2010-01-01' AND DATE '2011-03-31'
GROUP BY grade, term_months
HAVING count(*) >= 100
ORDER BY grade, term_months;

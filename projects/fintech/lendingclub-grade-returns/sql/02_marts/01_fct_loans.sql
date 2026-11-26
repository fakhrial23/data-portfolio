-- One row per loan with the fields the analysis needs.
-- net_cash = cash received minus the collection fee paid out of recoveries (the headline basis).
-- is_complete_cohort: the file was cut in May 2016, so a 60-month loan issued after March
-- 2011 had not finished yet. Only those that already defaulted or were repaid early are in
-- the file, which overstates their losses. They are kept here (so row counts reconcile)
-- but every analysis query leaves them out. 36-month loans are all complete.
-- Vintage: 2007 has only 185 loans, so it is merged with 2008 to keep every point well populated.
DROP TABLE IF EXISTS fct_loans CASCADE;
CREATE TABLE fct_loans AS
SELECT
    loan_id,
    grade,
    purpose,
    substring(term_text FROM '^[0-9]+')::int                 AS term_months,
    issue_month,
    CASE WHEN extract(year FROM issue_month) <= 2008 THEN '2007-2008'
         ELSE extract(year FROM issue_month)::int::text END  AS vintage,
    (NOT (substring(term_text FROM '^[0-9]+')::int = 60
          AND issue_month > DATE '2011-03-31'))      AS is_complete_cohort,
    funded_amnt,
    installment,
    int_rate,
    (loan_status = 1)                                        AS defaulted,
    total_pymnt                                              AS cash_received,
    recoveries,
    collection_recovery_fee                                  AS collection_fee,
    total_pymnt - collection_recovery_fee                    AS net_cash,
    CASE WHEN last_pymnt_d IS NULL THEN NULL
         ELSE (extract(year FROM last_pymnt_d) - extract(year FROM issue_month))::int * 12
              + (extract(month FROM last_pymnt_d) - extract(month FROM issue_month))::int
    END                                                      AS months_to_last_payment
FROM stg_loans;

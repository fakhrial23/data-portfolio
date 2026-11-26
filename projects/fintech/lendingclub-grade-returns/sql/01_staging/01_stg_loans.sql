-- One row per loan, typed. Nothing is dropped and nothing is guessed: a value that cannot be cast
-- raises an error (no TRY casts), so a changed file format is noticed instead of becoming NULL.
-- Only the columns this project uses are kept; free-text/identifying columns were never loaded.
DROP TABLE IF EXISTS stg_loans CASCADE;
CREATE TABLE stg_loans AS
SELECT
    id                                              AS loan_id,
    grade,
    purpose,
    trim(term)                                      AS term_text,           -- ' 36 months'
    replace(int_rate, '%', '')::numeric / 100       AS int_rate,            -- '13.23%' -> 0.1323
    to_date(issue_d, 'Mon-YY')                      AS issue_month,         -- 'Jul-10' -> 2010-07-01
    loan_status::int                                AS loan_status,         -- 1 = charged off
    loan_amnt::numeric                              AS loan_amnt,
    funded_amnt::numeric                            AS funded_amnt,
    installment::numeric                            AS installment,         -- scheduled monthly payment
    -- outcome side: only ever used to measure results
    out_prncp::numeric                              AS out_prncp,
    total_pymnt::numeric                            AS total_pymnt,
    total_rec_prncp::numeric                        AS total_rec_prncp,
    total_rec_int::numeric                          AS total_rec_int,
    total_rec_late_fee::numeric                     AS total_rec_late_fee,
    recoveries::numeric                             AS recoveries,
    collection_recovery_fee::numeric                AS collection_recovery_fee,
    to_date(NULLIF(last_pymnt_d, ''), 'Mon-YY')     AS last_pymnt_d
FROM raw_loans;

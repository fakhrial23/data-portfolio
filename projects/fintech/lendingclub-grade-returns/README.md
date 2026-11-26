# LendingClub: does the rate pay for the risk?

> Do the higher interest rates on riskier loan grades pay for their extra losses? Only partly: grade A collected 60% of the return it promised and grade G 29%, mostly because of defaults.

## Dataset
- Source: Kaggle competition [loan-default-pred](https://www.kaggle.com/competitions/loan-default-pred) (`loan_train.csv`), LendingClub loans | License: Kaggle competition data rules, to be read before publishing | Period: loans issued 2007-06 to 2011-12 (US) | Size: 27,003 finished loans, 23,588 analysed (60-month loans issued after March 2011 are left out because the file was cut before they finished)

## How to run
```bash
# from the repo root; needs DATABASE_URL in .env (see .env.example)
# put loan_train.csv in projects/fintech/lendingclub-grade-returns/data/raw/ first
uv run python -m shared.cli run fintech/lendingclub-grade-returns
```
`python/load.py` drops six free-text or identifying columns (`desc`, `title`, `emp_title`, `url`, `member_id`, `zip_code`) before loading, so they never reach the database.

## Structure
- `sql/01_staging` casts raw text to types (a value that cannot be cast raises an error)
- `sql/02_marts` `fct_loans`, one row per loan, with promised and net cash
- `sql/03_analysis` one query per chart, plus `grade_table` and `summary`; each becomes `outputs/<name>.json`
- `python/checks.py` 25 automated checks that gate the export
- `case-study.md` the written story shown on the website

## Key findings
1. Riskier grades promise far more than they pay: per dollar funded, grade A promised 12.0% and paid 7.1%; grade G promised 52.7% and paid 15.1%. Most of the gap is defaults.
2. The cash premium for risk is real but modest: net return rises from 7.1% (A) to 15.1% (G), a fraction of the extra promise.
3. Defaults arrive late: 64% of charged-off loans paid beyond month 12.
4. 60-month loans default more often than 36-month loans in every grade where both can be compared (for example grade C: 21.3% against 12.8%).

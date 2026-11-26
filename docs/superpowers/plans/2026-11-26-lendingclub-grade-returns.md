# LendingClub grade returns Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `projects/fintech/lendingclub-grade-returns`: a pipeline, quality gate, 5 charts and 4 KPIs that answer "do higher interest rates on risky grades pay for the losses?" from LendingClub 2007-2011 loans. Stops after the pipeline runs and the numbers are shown to the owner; case study comes after that review.

**Architecture:** Same shape as `projects/retail/olist-growth-quality`: `python/load.py` loads a slimmed CSV as text into schema `fintech_lendingclub_grade_returns`, SQL in `01_staging` (typing) -> `02_marts` (one row per loan with derived return fields) -> `03_analysis` (one query per chart), `python/checks.py` is the gate, `project.yaml` drives the site.

**Tech Stack:** PostgreSQL (Supabase, session pooler via `.env`), SQL, Python (uv, psycopg, pytest, ruff), existing `shared/` helpers and Astro site (no site code changes).

**Spec:** `docs/superpowers/specs/2026-11-25-lendingclub-grade-returns-design.md`. Reference implementation to copy patterns from: `projects/retail/olist-growth-quality/`. Process: `docs/ADDING_A_PROJECT.md`.

## Global Constraints

- Schema name: `fintech_lendingclub_grade_returns`; project path `projects/fintech/lendingclub-grade-returns/`; `status: draft` throughout (never `published` in this plan; the owner has not yet read the competition's "Competition Data" rules).
- Source file: only `loan_train.csv` from `C:\Users\fakhr\Downloads\loan-default-pred.zip` (27,003 rows, 47 columns), extracted into `data/raw/` (git-ignored). `loan_test.csv` and `loan_sample_submission.csv` are not used.
- Do NOT load `desc`, `title`, `emp_title`, `url`, `member_id`, `zip_code` into the database or any output. `id` is the loan key.
- Raw layer is all text; typing and cleaning are in SQL staging.
- Value base `funded_amnt`; default = `loan_status = 1` (given); headline return is NET of `collection_recovery_fee`: `(sum(total_pymnt) - sum(collection_recovery_fee)) / sum(funded_amnt) - 1`, gross shown alongside. Returns are simple (undiscounted, not annualised) unless labelled "approximate annualised".
- Outcome-side columns (`total_pymnt*`, `total_rec_*`, `recoveries`, `collection_recovery_fee`, `last_pymnt_*`, `out_prncp*`, `last_credit_pull_d`) measure results only; never used as origination attributes.
- Compare 36- vs 60-month terms only within the same issue vintage (60-month loans exist from 2010 only).
- Max 5 charts, max 4 KPIs, 12+ quality checks including cash reconciliation; two runs from an empty schema give identical outputs.
- Site text in English; no claim about Indonesia or today's market; say it is US 2007-2011 data. No Shipper/Pintek data.
- Known values to reproduce (from the spec's profiling): 27,003 loans; 3,977 defaults (14.7%); issue years 2007 185, 2008 1,091, 2009 3,283, 2010 8,055, 2011 14,389; default rate A 6.1% ... G 34.2%; net return overall 9.66% (gross 9.78%); net by grade A 7.14, B 9.56, C 10.04, D 10.26, E 11.92, F 12.84, G 11.63 (%); fee total 331,841 vs recoveries 2,604,177.
- Tool notes: use Edit/Write for files (never PowerShell Get/Set-Content: it breaks UTF-8); run commands from the repo root `C:\Users\fakhr\dev\personal\data-portfolio` with `uv run`; do not commit, push or deploy (owner commits at end of session).

## Review Focus

- Loans whose `last_pymnt_d` is NULL (never paid): months-to-last-payment must be NULL, not an error, and the loan still counts in returns. Test: staging keeps the row, annualisation ignores it.
- Text oddities in typed columns: `term` has a leading space (" 36 months"), `int_rate` and `revol_util` end in "%", dates are `Mon-YY` (e.g. `Jul-10`). Test: a row with each form types correctly and an unparseable value fails loudly (cast error), not NULL.
- Sparse 2007 vintage (185 loans): must be merged into a "2007-08" vintage so no chart point rests on fewer than ~1,000 loans. Test: every vintage in the vintage output has `loans >= 1000`.
- Small purposes: purposes under 300 loans must not appear as their own bar. Test: every row of the purpose output has `loans >= 300`.
- Running the pipeline twice (or on a schema that already has tables) must not duplicate rows. Test: row counts equal after a second run; outputs identical.
- Excluded identifying columns must not exist in any table of the schema. Test: information_schema query returns zero of the six names.

---

### Task 1: Project scaffold and slim loader

**Files:**
- Create: `projects/fintech/lendingclub-grade-returns/` from `templates/project-template/` (`cp -r`), then fill `AGENTS.md`, `project.yaml` (draft, no charts yet), `README.md` stub
- Create: `projects/fintech/lendingclub-grade-returns/python/load.py`
- Test: `tests/test_lendingclub_load.py`

**Interfaces:**
- Produces: `load.EXCLUDED_COLUMNS: tuple[str, ...]` (the six names above); `load.slim_csv(src: Path, dest: Path) -> int` (writes `src` without the excluded columns, returns row count); `load.load(conn: psycopg.Connection, schema: str, raw_dir: Path) -> None` (expects `loan_train.csv` in `raw_dir`, loads table `raw_loans`). Tests import the module by path (same approach as `tests/test_projects.py`; check how it loads project modules).

- [ ] **Step 1: Scaffold.** `cp -r templates/project-template projects/fintech/lendingclub-grade-returns`; delete `projects/fintech/.gitkeep` only if `check` complains; fill the project `AGENTS.md` (business question, audience, dataset + licence note "Kaggle competition loan-default-pred, LendingClub data; competition rules not yet read, do not publish", grain `fct_loans` one row = one loan, metric definitions from Global Constraints). Extract the CSV: `unzip -j -o` of `loan_train.csv` into `data/raw/`.
- [ ] **Step 2: Write failing tests** in `tests/test_lendingclub_load.py`: `test_slim_csv_drops_identifying_columns` (tmp CSV with all 47 header names and 2 rows, including a `desc` containing a comma and a newline inside quotes: result header has none of `EXCLUDED_COLUMNS`, has 41 columns, 2 rows returned, other values unchanged); `test_slim_csv_missing_column_raises` (header without `desc` raises `ValueError` naming it, so a changed file is noticed).
- [ ] **Step 3: Run** `uv run pytest tests/test_lendingclub_load.py -v`. Expected: FAIL (module/functions missing).
- [ ] **Step 4: Implement `slim_csv`** with the `csv` module (handles quoted newlines), UTF-8 in and out; `load` writes `data/raw/loan_train.slim.csv` (also git-ignored through `data/raw/`) then calls `shared.db.load_csv_as_text(conn, schema, "raw_loans", slim_path)` and prints the row count. Missing source raises `FileNotFoundError` with the download hint (copy wording style from Olist `load.py`).
- [ ] **Step 5: Run tests.** Expected: PASS. Then `uv run ruff check . && uv run ruff format --check .`.

### Task 2: Staging and mart

**Files:**
- Create: `sql/01_staging/01_stg_loans.sql`, `sql/02_marts/01_fct_loans.sql` (inside the project folder)
- Test: `tests/test_lendingclub_pipeline.py` (DB integration; skip when no `DATABASE_URL`, same pattern as `tests/test_db_integration.py`)

**Interfaces:**
- Consumes: table `raw_loans` (all text, 41 columns) from Task 1.
- Produces: `stg_loans` (typed, one row per raw row, nothing dropped) and `fct_loans`, one row per loan, columns: `loan_id text` (PK), `grade text`, `term_months int` (36/60), `purpose text`, `issue_month date`, `vintage text` ('2007-08', '2009', '2010', '2011'), `funded_amnt numeric`, `int_rate numeric` (0.1323 for 13.23%), `defaulted boolean`, `cash_received numeric` (= `total_pymnt`), `recoveries numeric`, `collection_fee numeric`, `net_cash numeric` (= `total_pymnt - collection_recovery_fee`), `months_to_last_payment int` (NULL when no last payment; months between `issue_month` and `last_pymnt_d`).

- [ ] **Step 1: Write failing tests:** `test_fct_loans_has_one_row_per_loan` (27,003 rows after running staging+marts; count distinct `loan_id` equal); `test_term_and_rate_are_typed` (`select distinct term_months` = {36, 60}; `max(int_rate) < 0.3`); `test_excluded_columns_not_in_schema` (information_schema has none of the six names in any table of the schema); `test_vintages_cover_all_loans` (sum of loans per vintage = 27,003, and 2007-08 = 1,276).
- [ ] **Step 2: Run** them with the pipeline's load + SQL steps (use `shared.cli.run_project` with the project, or the helpers in `shared/db.py`; follow how `test_db_integration.py` sets up a throwaway schema and drops it). Expected: FAIL (tables missing).
- [ ] **Step 3: Implement staging SQL.** Casts: `trim(term)`, strip `%` for `int_rate`/`revol_util` (divide by 100), `to_date(issue_d,'Mon-YY')`, numeric money columns, `NULLIF(last_pymnt_d,'')`. `DROP TABLE IF EXISTS ... CASCADE` before each `CREATE TABLE AS` so reruns are safe. Unparseable values must raise (no `TRY` casts).
- [ ] **Step 4: Implement mart SQL** exactly the columns above; vintage rule: issue year 2007 or 2008 -> '2007-08', else the year as text.
- [ ] **Step 5: Run tests.** Expected: PASS. Spot check by hand: overall `sum(net_cash)/sum(funded_amnt)-1` = 0.0966 and the grade A net = 0.0714.

### Task 3: Quality gate

**Files:**
- Modify: `python/checks.py` (project) with `run(conn, schema) -> Checks` (same signature as Olist)
- Test: extend `tests/test_lendingclub_pipeline.py`

**Interfaces:**
- Consumes: `shared.quality.Checks` (`row_count`, `unique`, `not_null`, `custom`), `fct_loans`, `stg_loans`.
- Produces: 12+ checks that stop the export on any failure.

- [ ] **Step 1: Write failing tests:** `test_checks_pass_on_clean_data` (all pass, count >= 12); `test_checks_fail_on_bad_row` (inside a transaction, update one `fct_loans` row to `net_cash = net_cash + 100`; the "cash received reconciles" check fails and names it; roll back).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement the checks:** `raw_loans` row count exactly 27,003; unique `loan_id` in `fct_loans`; not-null on `loan_id, grade, term_months, issue_month, funded_amnt, defaulted, net_cash`; `grade` only in A-G; `term_months` in (36, 60); `issue_month` between 2007-06-01 and 2011-12-31; `funded_amnt > 0` for all; every loan finished (`out_prncp` all 0 in staging); **cash reconciliation 1:** `total_pymnt` = `total_rec_prncp + total_rec_int + total_rec_late_fee + recoveries` within 0.01 per row (zero rows off); **reconciliation 2:** `collection_recovery_fee <= recoveries` per row, and totals equal 331,841 / 2,604,177 within 1 (rounded); defaulted share between 14% and 15.5%; no loan returns more than `funded_amnt * 1.6` in cash (sanity bound; adjust only if the data says so and record why in the case study); excluded columns absent (same query as the pipeline test).
- [ ] **Step 6: Run tests.** Expected: PASS. Keep the "saw it fail on a bad row" evidence for the final report.

### Task 4: Analysis queries, charts and KPIs

**Files:**
- Create: `sql/03_analysis/{grade_rate_vs_return,default_timing,term_within_vintage,return_by_vintage,return_by_purpose,summary,grade_table}.sql`
- Modify: `project.yaml` (charts + kpis; keep `status: draft`, no `featured`)
- Test: extend `tests/test_lendingclub_pipeline.py`

**Interfaces:**
- Consumes: `fct_loans`. Output file name = SQL file name (as in Olist). Declaring charts follows the `project.yaml` shape in the Olist project (`type`, `x`, `y`, `series`, `y_format`, `horizontal`, `caption`).
- Produces (columns):
  - `grade_rate_vs_return`: `grade, measure, value` with measures "Rate charged" (funded-weighted `int_rate`) and "Net cash return" (net return, simple); line chart, `x: grade, y: value, series: measure, y_format: percent`.
  - `default_timing`: `bucket, share, defaulted_loans` for defaulted loans only, bucketed by `months_to_last_payment` ("0-3 months", "4-6", "7-12", "13+", "Never paid"); bar chart, ordered left to right with an order column used only for sorting (see Olist `review_by_delivery.sql`).
  - `term_within_vintage`: `grade, term, value` = net return by grade and term for issue years 2010-2011 only; line, series `term`.
  - `return_by_vintage`: `vintage, measure, value` = net cash return and default rate per vintage; line.
  - `return_by_purpose`: `purpose, net_return, loans` for purposes with `loans >= 300`, ordered by return descending; horizontal bar.
  - `summary` (one row): `loans, funded_total, net_return, gross_return, default_rate, approx_annualised_net_return` for the 4 KPIs (loans, default rate, net return, approximate annualised net return with the note "Approximation: average months to last payment").
  - `grade_table` (not charted; for the case study): per grade `loans, default_rate, avg_rate, gross_return, net_return, approx_annualised_net_return, avg_months_to_last_payment`.
- Approximate annualised return: `net_return / (funded-weighted average of months_to_last_payment, NULLs excluded, / 12)`; always labelled "approximate" in captions and KPI notes.

- [ ] **Step 1: Write failing tests:** every analysis file returns rows and the exported JSON exists (via `run_project`); `test_vintage_output_has_enough_loans` (every vintage row's underlying loans >= 1,000 — expose `loans` in the SQL for this, drop it from the chart columns if the chart config does not need it); `test_purpose_output_min_loans` (all `loans >= 300`); `test_grade_net_returns_match_profile` (A 0.0714, D 0.1026, G 0.1163 within 0.0005); `test_term_within_vintage_only_2010_2011`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Write the SQL files and chart/KPI declarations.** Chart titles state the finding in the Olist style but only once the numbers are seen: write neutral titles first (e.g. "Rate charged versus cash actually earned, by grade") and reword after the owner reviews.
- [ ] **Step 4: Run tests and** `uv run python -m shared.cli check`. Expected: PASS.

### Task 5: Full run on Supabase and review stop

**Files:**
- Modify: `README.md` of the project (stub with how to run and the data-rules warning); no other files.

- [ ] **Step 1:** `uv run python -m shared.cli run fintech/lendingclub-grade-returns` against Supabase (`.env`, schema `fintech_lendingclub_grade_returns`). Expected: loads 27,003 rows, all checks pass, outputs written to `outputs/`.
- [ ] **Step 2:** Run again; compare the outputs folder byte-for-byte (hash both runs, ignoring `quality.json` timestamp if any). Expected: identical.
- [ ] **Step 3:** Check Supabase size stays far below the 280 MB free space (`select pg_size_pretty(sum(pg_total_relation_size(...)))` for the schema).
- [ ] **Step 4:** Start the site (`cd site && npm run dev`) and look at the project page at desktop, 390px and dark mode (Playwright screenshots as in earlier sessions); fix rendering problems only.
- [ ] **Step 5: STOP.** Report to the owner, in plain Indonesian with a table: the five chart numbers, what surprised, what the data does and does not support, the three known caveats (US 2007-2011, simple returns, sample of unknown method), and the open gate (rules text). Do not write the case study or change status before the owner reacts.

## Self-review notes

- Spec coverage: question by grade (Task 4 chart 1), term/purpose/vintage (charts 3-5), default timing (chart 2), reconciliation + 12 checks (Task 3), identical reruns (Task 5), excluded columns (Tasks 1-3), rules gate (Global Constraints, Task 5 stop), net headline with gross alongside (Task 4 `grade_table`, `summary`). Case study and `published` are intentionally after the owner's review.
- Not in this plan on purpose: case study, featured headline, publishing, commit.

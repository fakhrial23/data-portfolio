# Fintech project: do higher interest rates pay for the losses? (LendingClub 2007-2011)

Status: design, waiting for approval. Planned location: `projects/fintech/lendingclub-grade-returns/`.

## Intent and why
The portfolio owner is a data/BI analyst with a lending-fintech background (Indonesia). This is the second portfolio project and the first in the `fintech` category. It should show what a lending analyst does all day: look at a loan book by risk segment and say where the lender earns its money and where it loses it, with numbers a credit head can act on.

It must not feel like the standard "predict default with a classifier" tutorial. The angle is **realised cash returns**: for every loan the data records what was paid back (principal, interest, late fees, recoveries), so we can ask the question a portfolio owner asks, "does the extra interest on risky grades actually cover the extra losses?"

## Audience and decision
A head of credit or portfolio at a consumer lender. Decision: which risk segments (grade, term, purpose) to grow, price differently or tighten.

## Data (verified by profiling the file on 2026-11-25)
- Source: Kaggle competition `loan-default-pred` (`loan_train.csv`, downloaded by the owner). It is a 2024 re-packaging of LendingClub loans (`url` column points to lendingclub.com). Issue dates 2007-06 to 2011-12; last payment dates run to 2016-05.
- `loan_train.csv`: 27,003 loans, 47 columns, `loan_id` (column `id`) unique. `loan_status`: 1 = defaulted/charged off (3,977, 14.7%), 0 = fully paid. Every loan is finished (`out_prncp` is 0 for all rows), so there is no "still running" bias.
- `loan_test.csv` (11,574 rows) has no outcome column: not used. `loan_sample_submission.csv`: not used.
- Loans per issue year: 2007 185, 2008 1,091, 2009 3,283, 2010 8,055, 2011 14,389. 60-month loans exist only from 2010 (26.7% of 2010, 31.1% of 2011).
- Default rate rises with grade: A 6.1%, B 12.2%, C 17.5%, D 22.3%, E 27.5%, F 31.5%, G 34.2%.
- `total_pymnt` = principal received + interest received + late fees + recoveries (reconciles to within 0.01 on every row).
- First look at simple realised return, `sum(total_pymnt)/sum(funded_amnt) - 1`, overall 9.8%: A 7.2%, B 9.6%, C 10.2%, D 10.4%, E 12.1%, F 13.1%, G 12.0%. These are undiscounted and not annualised; treat as a first look, not a finding.
- It is a sample of the LendingClub book of unknown sampling method.

## Goals
- Answer: by grade (and then term, purpose, vintage), what did loans earn once defaults and recoveries are counted, and how does that compare to the rate charged?
- Show default timing and vintage differences (issue quarter or half-year).
- Five charts and at most four KPIs; a case study with findings and recommendations in the repo's standard format; 12+ automated quality checks including a reconciliation of cash received.
- Runs end to end with one command from an empty schema and gives identical outputs twice.

## Non-goals
- No prediction model or scoring.
- No claim that results apply to Indonesia or to today's market; the case study says plainly that it is US data from 2007-2011 (financial-crisis era).
- No platform fee, funding cost or tax; returns are gross lender cash returns. No rejected applications (not in the data), so no approval-cutoff analysis.

## Anti-goals (a failure even if it runs)
- Reads like a copy of a tutorial.
- Presents a correlation as proof that a grade "causes" losses, or presents simple returns as annualised returns.
- Publishes outputs before the competition data rules have been read and judged to allow a public portfolio.
- Puts personal or free-text fields (employer, loan description, zip code, member id) in the database or outputs.

## Constraints
- Free Supabase: 500 MB limit, about 218 MB already used by the Olist project, so about 280 MB free. This dataset is small (17 MB raw), well inside that.
- Repo conventions: one schema `fintech_lendingclub_grade_returns`; raw files as text, cleaning in SQL staging; marts; one query per chart in `03_analysis`; `project.yaml` drives the site; raw data is git-ignored and not committed; public data only (never Shipper or Pintek data).
- The site is in English; replies to the owner are in Indonesian.
- Data rules gate: the competition's "Competition Data" rules text must be read before publishing (building locally is fine). If the rules forbid public use, stop.

## Approaches considered
1. **Realised returns and vintages (chosen).** Uses the cash-flow columns for a result a portfolio owner cares about; hard to mistake for a tutorial; needs no model. Trade-off: no payment dates, so annualising is an approximation.
2. **Default prediction model.** Rejected: the most common use of this data, not a BI deliverable, and the outcome-side columns leak the answer.
3. **Approval-cutoff simulation.** Rejected: there are no rejected applicants, so we cannot see who a stricter cutoff would have turned away.

## Decisions already made (with the reason)
- Order value base: `funded_amnt` (what the lender actually advanced). 1,267 loans have `funded_amnt` different from `loan_amnt`.
- Default definition: `loan_status = 1` (charged off) as given.
- Compare terms within the same issue vintage, because 60-month loans only exist from 2010 and a raw term comparison would be mixed up with vintage.
- **Where the data is and how it loads (answered by the conversation):** the owner's download is `C:\Users\fakhr\Downloads\loan-default-pred.zip`. The builder extracts only `loan_train.csv` into `projects/fintech/lendingclub-grade-returns/data/raw/` (git-ignored). Loading uses the same repo loader and the same `.env` Supabase connection as the Olist project (`shared.db.load_csv_as_text`, session pooler, password with `/` already URL-encoded). A scratch copy used for profiling exists outside the repo.
- **Headline return is net of the collection fee (builder's call, marked as such):** `(sum(total_pymnt) - sum(collection_recovery_fee)) / sum(funded_amnt) - 1`, with the gross figure shown alongside. The fee is paid out of recoveries (it never exceeds them: 331,841 against 2,604,177 in total), and it lowers each grade's return by only 0.04 to 0.35 points (overall 9.78% gross, 9.66% net), so it does not change the grade ranking. The first-look figures above are gross; net: A 7.14%, B 9.56%, C 10.04%, D 10.26%, E 11.92%, F 12.84%, G 11.63%. The "cash received" quality check reconciles gross recoveries first, then the fee.
- Do not load free-text or identifying columns (`desc`, `title`, `emp_title`, `url`, `member_id`, `zip_code`). `id` is kept as the loan key.
- Outcome-side columns (`total_pymnt*`, `total_rec_*`, `recoveries`, `collection_recovery_fee`, `last_pymnt_*`, `out_prncp*`, `last_credit_pull_d`) are used only to measure results, never as "at origination" attributes.

## Left to the builder
- Exact chart choice and bucketing (income bands, vintage granularity, how to treat the sparse 2007 vintage).
- Method for the annualised-return approximation (for example average months from issue to last payment, weighted by funded amount) as long as it is labelled an approximation.
- Quality-check list, check thresholds, wording of the case study.

## Open for the owner
- The text of the competition's Rules, "Competition Data" section (needed before publishing).
- Whether `status` may be set to `published` after the rules are judged acceptable.

# Project guide: LendingClub grade returns

Repo-wide rules are in the root `AGENTS.md` and `CONTEXT.md`; this file holds only what is specific to this project. Design: `docs/superpowers/specs/2026-11-25-lendingclub-grade-returns-design.md`; plan: `docs/superpowers/plans/2026-11-26-lendingclub-grade-returns.md`.

- **Business question:** Do the higher interest rates charged on riskier loan grades actually pay for their extra losses, once defaults and recoveries are counted?
- **Audience / decision:** A head of credit or portfolio at a consumer lender, deciding which risk segments (grade, term, purpose) to grow, reprice or tighten.
- **Dataset:** Kaggle competition `loan-default-pred` (`loan_train.csv`), a re-packaging of LendingClub loans issued 2007-06 to 2011-12 (US, financial-crisis era). 27,003 finished loans, 47 columns (23,588 analysed, see Population below). **The competition's Competition Data rules have NOT been read yet: do not set `status: published` before they are.** `loan_test.csv` has no outcome column and is not used.
- **Grain of the main fact table:** `fct_loans`, one row = one loan.
- **Project-specific metric definitions:**
  - Value base = `funded_amnt` (what the lender advanced), not `loan_amnt`.
  - Default = `loan_status = 1` as given.
  - Net cash return = `(sum(total_pymnt) - sum(collection_recovery_fee)) / sum(funded_amnt) - 1`; gross = without the fee. Simple, undiscounted, not annualised. "Approximate annualised" = net return / (funded-weighted average months from issue to last payment / 12).
  - Promised return = `sum(installment * term_months) / sum(funded_amnt) - 1`: what the lender would earn if every loan were repaid as scheduled. Same basis as the net cash return (whole life, simple), so the gap is what defaults and early repayment took away. The annual rate is NOT compared with these totals (different units).
  - **Population:** 60-month loans issued after March 2011 are left out of every analysis (`fct_loans.is_complete_cohort = false`, 3,415 loans). The file was cut in May 2016, so those loans had not finished: only the ones that already defaulted or were repaid early are in the file (29.6% of them charged off), which overstates losses. All 36-month loans are complete. Analyses therefore cover 23,588 loans.
  - Terms are compared on default rates only, for loans issued 2010-01 to 2011-03. A whole-life simple return flatters the longer loan (more time to earn), so it is not used to compare terms. The vintage chart uses 36-month loans only.
  - Gap decomposition: promised - net = `lost_to_default` (charged-off loans) + `forgone_early_payoff` (fully repaid loans that paid less than scheduled). Early payoff is not a loss for the lender (capital comes back early); the "share of the promise collected" mixes both, so it is a description, not a performance KPI.
  - Outcome-side columns (`total_pymnt*`, `total_rec_*`, `recoveries`, `collection_recovery_fee`, `last_pymnt_*`, `out_prncp*`) measure results only, never origination attributes.
- **Not loaded on purpose:** `desc`, `title`, `emp_title`, `url`, `member_id`, `zip_code` (free text or identifying).
- **Known data issues and how they are handled:** 60-month loans issued after March 2011 are cut off by the end of the file (left out, see Population); sparse 2007 vintage (185 loans) is merged with 2008 as "2007-2008"; sample of unknown sampling method; no rejected applications; no payment dates, so no true annualised return.
- **Status / next step:** draft. Pipeline, 25 checks, 5 charts and case study built; an independent review found the censoring problem (fixed). Before `published`: the owner reads the case study and the Kaggle competition data rules.

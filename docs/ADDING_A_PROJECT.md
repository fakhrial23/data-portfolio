# Adding a project

Goal: a new folder that passes `check`, runs end to end, and shows up on the website without touching site code.

## 1. Create it from the template
```bash
cp -r templates/project-template projects/<category>/<slug>   # slug: lowercase-with-dashes
```
Category is the parent folder (`retail`, `fintech`, or a new one). The Postgres schema becomes `<category>_<slug>` (dashes → underscores, max 63 chars).

## 2. Deep dive before building (fill in the project's `AGENTS.md`)
Business question, who decides what, dataset + license, grain of the main fact table, metric definitions, known data issues. Do this first; it decides everything after.

## 3. Build in order
1. `project.yaml`: title, summary, tools, dataset (name, source URL, license). Keep `status: draft`.
2. `python/load.py`: download + `shared.db.load_csv_as_text` for each file.
3. `sql/01_staging` → `sql/02_marts`: one file per table, numbered for order.
4. `python/checks.py`: unique keys, no NULLs in required fields, dates inside the data period, totals that reconcile with the source.
5. `sql/03_analysis/<name>.sql`: one query per chart; aggregated; the file name is the output name.
6. Declare each chart in `project.yaml` (`type: line|bar`, `x`, `y` column names; `series` for several lines, `horizontal` for ranked bars). Add up to 4 `kpis` (optional), and a `headline` if this should be the featured project. The first chart you declare is also the mini preview on the project's card on the home page; put `card: true` on another chart if its first series would read badly as one number (the card shows first value to last value of the first series only). Add `takeaways` (1 to 3 plain sentences) to show the answer above the charts, and `card_summary` (one short sentence, under 160 characters) when the `summary` is too long for the home card.
7. Run it: `uv run python -m shared.cli run <category>/<slug>`.
8. Write `case-study.md` (structure is in the template) and fill `README.md` key findings.

## 4. Definition of done
- [ ] `uv run python -m shared.cli check` passes (at most one `featured` project overall)
- [ ] The pipeline runs from an empty schema with one command and gives the same outputs twice
- [ ] Quality checks run and pass (and you saw them fail on a deliberately bad row at least once)
- [ ] 5 random numbers in the case study traced back to a query result
- [ ] Source and license stated; no row-level personal data in `outputs/`
- [ ] Site shows it correctly on desktop, phone width (390px) and dark mode (`cd site && npm run dev`; restart it after adding a folder)
- [ ] `outputs/quality.json` exists and shows the number of checks that passed
- [ ] The dataset's licence/rules allow a public portfolio (read them; record the licence in `project.yaml`)
- [ ] `status: published` set last

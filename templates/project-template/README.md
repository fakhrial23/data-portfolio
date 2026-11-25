# <Project title>

> One-sentence business question and the headline finding.

## Dataset
- Source: <link> | License: <license> | Period: <dates> | Size: <rows>

## How to run
```bash
# from the repo root; needs DATABASE_URL in .env (see .env.example)
uv run python -m shared.cli run <category>/<slug>
```
Raw data is downloaded by `python/load.py` into `data/raw/` (git-ignored).

## Structure
- `sql/01_staging` casts and cleans raw text tables
- `sql/02_marts` builds analysis-ready tables
- `sql/03_analysis` one query per chart; each becomes `outputs/<name>.json`
- `python/` loading, quality checks, any statistics SQL cannot do
- `case-study.md` the written story shown on the website

## Key findings
1. <finding with a number>
2. <finding with a number>

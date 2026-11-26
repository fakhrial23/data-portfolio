# Data Portfolio

End-to-end data/BI analysis projects, grouped by category. Each one takes a public dataset from raw files to a SQL model, a quality gate, interactive charts, and a written case study with recommendations.

Website: https://fakhrial23.github.io/data-portfolio/

## Projects

| Category | Project | Question | Status |
|---|---|---|---|
| Retail | [Olist: growth that does not come back](projects/retail/olist-growth-quality/) | Where does a marketplace's growth come from, and does a bad delivery cost it repeat buyers? | published |
| Fintech | [LendingClub: does the rate pay for the risk?](projects/fintech/lendingclub-grade-returns/) | Do the higher interest rates on riskier loan grades pay for their extra losses? | draft (in review, not on the site yet) |

_Run `uv run python -m shared.cli list` for the live list._

## How it works
```
public dataset → Postgres (one schema per project) → SQL: staging → marts → analysis
              → quality checks → small JSON files → static website (charts + case study)
```
The website reads committed JSON, not the database, so it stays online even when the free database is paused.

## Run it yourself
Requirements: Python 3.11+, [uv](https://docs.astral.sh/uv/), Node 20+, and any PostgreSQL (a free Supabase project or a local Postgres).

```bash
uv sync
cp .env.example .env        # then set DATABASE_URL
uv run python -m shared.cli test-connection
uv run python -m shared.cli run <category>/<slug>

cd site && npm install && npm run dev      # http://localhost:4321/
```

Tests: `uv run pytest` (database tests are skipped when `DATABASE_URL` is not set).

## Repo guide
- `projects/<category>/<slug>/`: one project
- `shared/`: loading, quality checks, export, CLI
- `templates/project-template/`: starting point for a new project (see `docs/ADDING_A_PROJECT.md`)
- `site/`: Astro website
- `AGENTS.md`, `CONTEXT.md`: guidance for AI assistants and shared definitions

All data is public and credited to its source in each project's `project.yaml`.

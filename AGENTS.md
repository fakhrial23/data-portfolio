# data-portfolio: Agent Guide

A personal Data/BI-analyst portfolio. One repo, many end-to-end analysis projects grouped by category (retail, fintech, ...). Each project goes: public dataset → Postgres → SQL stages → small JSON → interactive charts + written case study on a static website (GitHub Pages).

Domain terms, metric definitions and writing standards: `CONTEXT.md`. Adding a project: `docs/ADDING_A_PROJECT.md`.

## Hard rules
- **Public data only.** Never use or mention data, table names, metrics or numbers from the owner's current or former employers or clients (this repo is public). Every dataset needs name + source URL + license in `project.yaml`.
- **Secrets**: `DATABASE_URL` lives only in `.env` (git-ignored). Never print, log, paste or commit it. Do not ask the user to paste it in chat.
- **Do not commit or push unless asked.** Do not create GitHub repos or enable Pages unless asked. Use the repo's local git identity (personal); do not change global git config.
- Do not hand-edit generated files in `projects/*/*/outputs/`; change the SQL in `sql/03_analysis/` and re-run.
- Keep it simple: no dbt, no extra frameworks, no dashboards outside the website unless the owner decides so.

## Layout
```
projects/<category>/<slug>/   one project (project.yaml, README.md, AGENTS.md, case-study.md, sql/, python/, outputs/, data/raw/)
shared/                       Python helpers + CLI (projects.py, db.py, quality.py, export.py, cli.py)
templates/project-template/   copy this to start a project
site/                         Astro website (src/styles, src/components, src/lib); reads projects/ at build time, no per-project code
tests/                        pytest (pure tests run anywhere; DB tests need DATABASE_URL)
```
Category = parent folder name. Postgres schema = `<category>_<slug>` with `-` → `_` (one schema per project).

## Commands (run from repo root; Python 3.11+, uv, Node 20+)
```bash
uv sync                                        # install Python deps
uv run ruff check . && uv run ruff format --check .
uv run pytest                                  # DB integration tests skip without DATABASE_URL
uv run python -m shared.cli list               # all projects + status
uv run python -m shared.cli check              # validate every project.yaml (no DB)
uv run python -m shared.cli test-connection    # needs .env
uv run python -m shared.cli run <category>/<slug> [--skip-load]   # load → staging → marts → checks → export
cd site && npm install && npm run dev          # website at http://localhost:4321/
cd site && npm run build                       # static build into site/dist
```

## Site design rules (calm Metabase-style dashboard; keep consistent)
Look: minimal, clean, Japanese-calm. Left sidebar (Home, one link per category, About) and a main area of white cards on a very light grey page; on narrow screens the sidebar becomes a top bar with a no-JS `<details>` menu. Spec and reasoning: `docs/superpowers/specs/2026-11-24-site-redesign-design.md`.
- **Where things live:** tokens in `site/src/styles/tokens.css` (light block, `prefers-color-scheme` dark block, `[data-theme='dark']` block; the two dark blocks must stay identical), global layout/page rules in `site/src/styles/site.css`, sidebar markup in `site/src/components/Sidebar.astro` fed by the pure `buildNav()` in `site/src/lib/nav.mjs`. `Base.astro` `current` is `'home'`, `'about'` or `` `category:<slug>` ``.
- **Type:** Inter (self-hosted via `@fontsource/inter`) for everything; `tabular-nums` on KPI values, tables and chart text; system monospace only for code blocks. Body 15px, page title about 24-30px, no uppercase tracked labels.
- **Surfaces:** page `--paper`, cards `--surface` with a 1px `--rule` border and 8px radius, no shadow. Accent is one muted indigo (`--accent`, `--accent-text`). No gradients, glow, glass, icon cards, nav icons, emoji or generic marketing copy.
- **Theme switch:** an Auto / Light / Dark control (`ThemeToggle.astro`, in the sidebar foot and the phone menu panel). The choice is `data-theme` on `<html>` (Auto = no attribute, follows the system) and is saved in `localStorage` key `theme` (Auto removes the key). `src/lib/theme.mjs` holds the pure, tested helpers and `themeInitScript`, injected inline in the `<head>` (`Base.astro`) so the saved choice applies before first paint; keep that script self-contained. The control is rendered `hidden` and revealed by its script (no JS = no control, site follows the system). After a change it dispatches `themechange` on `window`; anything that reads colour tokens at draw time (`Chart.astro`) must redraw on it. Any new CSS that sets `display` on a hideable element needs an explicit `[hidden]` rule.
- **Colour tests:** `site/test/tokens.test.mjs` enforces contrast in all three token blocks (text 4.5:1, ink 7:1, series marks 3:1 with a documented relief for light slots 3-5). Run `npm test` after touching `tokens.css`.
- **Chart colours:** a single series, and a highlighted bar, use `--accent`; 2+ series use `--series-1..8` in order (indigo-leaning blue, orange, aqua, yellow, magenta, green, violet, red). Never reorder or add hues without re-validating both modes with the dataviz skill's `validate_palette.js` (light surface `#ffffff`, dark surface `#171a21`); light slots 3-5 are below 3:1, which is allowed only because every chart has a data table. `--hanko` (vermilion) is used only for a chart annotation and its dot.
- **Charts:** takeaway titles, 2px lines, markers with a surface ring, bars at most 24px thick with 4px rounded data end, hairline grid, legend for 2+ series, direct end labels only when they do not collide, hover tooltip, data table under every chart. Each chart sits in a card.
- **Chart labels on phones:** `src/lib/chartlabels.mjs` (`wrapLabel`, `endLabelMargin`, `canShowEndLabels`) keeps labels readable at 320-390px: long bar labels wrap at spaces (rotated only when a single word cannot fit), and direct end labels on lines are drawn only when they take under a third of the width (otherwise the legend alone names the series).
- **Card text:** `cardSummary` (`home.mjs`) shows `card_summary` if set (under 160 characters, validated), else the featured project's `headline`, else `summary`.
- **Key takeaways:** optional `takeaways` in project.yaml (1 to 3 plain sentences, max 240 characters each, validated in `shared/projects.py`) render above the charts via `Takeaways.astro`.
- **Home page:** `site/src/pages/index.astro` = `Intro.astro` (card from `profile.json`; "View projects" scrolls to `#projects`) + category chips (links to `/c/<slug>/`, no JS filter) + a grid of `ProjectCard.astro`. Logic lives in pure, tested helpers: `src/lib/home.mjs` (`orderProjects`, `introLinks`, `cardSummary`) and `src/lib/minichart.mjs` (`miniChart`: the card preview is the project's first chart, drawn at build time from its output JSON as inline SVG; shapes that would mislead, such as a line from one point or bars with negative values, are skipped). Cards must not use `overflow: hidden` (it clips the focus ring); `--on-accent` is the text colour on filled accent buttons. Spec: `docs/superpowers/specs/2026-11-24-landing-library-design.md`.
- **Card number and caption:** under the mini chart a project card shows one number and the chart's takeaway title. The chart shown is the one marked `card: true` in project.yaml (else the first chart; `pickCardChart` in `cardstat.mjs`), so a project can choose the clearest chart for the card without reordering its page; at most one per project (validated in `shared/projects.py`). `src/lib/cardstat.mjs` (`cardStat`) computes it from the same rows as the preview (`usableRows` in `minichart.mjs`: first named series, numeric y only; line rows with ISO dates are read oldest-first like the full chart). Line charts show the relative change from the first to the last point (`+60.0%`, period from the x labels, or full dates inside one month), but a chart with `y_format: percent` shows the change in percentage points (`+1.0 pp`), never a relative change of a rate. No number is shown when it would mislead: a zero or negative start, one point, a change above 1000%, bar charts with a single bar, negatives, all zeros or more than 12 bars (the preview draws at most 12), or an unformattable currency (`shared/projects.py` requires a 3-letter code). With a `series` column the note starts with the series name (`New: Jan 2025 → Jun 2025`), because the number describes that series only. Bar charts show the largest value and `<category> leads`. Never type this number anywhere. Because the first chart is the preview, put the chart that tells the story first in `project.yaml`.
- **At a glance:** the right side of the introduction card (`glanceFacts` in `home.mjs`) counts projects, distinct public dataset names and passed data checks from the loaded projects; zero facts are hidden, and with none the card stays single-column.
- **Social preview (LinkedIn etc.):** `src/lib/seo.mjs` (`socialMeta`) builds the Open Graph/Twitter tags and canonical link in `Base.astro`. Absolute urls (`og:url`, `og:image`, canonical) are emitted only when `SITE_URL` is set at build time and always include `SITE_BASE`; without it they are omitted (a relative `og:image` would be wrong). The image is the static `site/public/og.png` (1200x630): it is a snapshot of `profile.json` (name, role, headline, skills), so re-render it after changing those: `node tools/og-card.mjs` writes `tools/.og-card.html` (git-ignored) from `tools/og-card.template.html`; serve the `site/` folder with any static server (the template loads Inter from `node_modules`; `file://` is blocked in the test browser) and take a 1200x630 screenshot to `public/og.png`. After deploying, check a shared link with LinkedIn's Post Inspector, which caches previews.
- **Verify UI changes** with screenshots (desktop 1440, 1024, 390px, light and dark) and an overflow check (`document.documentElement.scrollWidth <= window.innerWidth`) before calling them done. `npm run dev` allows one server per project (`npx astro dev stop` first).

## Gotchas
- `npm run dev` caches the list of project pages: after adding a project folder, restart the dev server (a production build always sees it). Dev also shows draft/placeholder projects; production builds show only `published` unless `SHOW_UNPUBLISHED=1`.
- GitHub Pages build: `SITE_URL=https://<user>.github.io SITE_BASE=/<repo> npm run build`. In Git Bash on Windows prefix with `MSYS_NO_PATHCONV=1`, otherwise `/<repo>` is rewritten to a `C:/Program Files/Git/...` path.
- Supabase: use the *Session pooler* connection string; the direct connection is IPv6-only on the free plan.

## Conventions
- **Pipeline stages**: `python/load.py` loads raw files as all-text tables → `sql/01_staging` (types, cleaning, renames) → `sql/02_marts` (analysis-ready tables) → `python/checks.py` (quality gate, must pass) → `sql/03_analysis/<name>.sql` (one query per chart, result exported to `outputs/<name>.json`).
- SQL is PostgreSQL dialect, files prefixed `01_`, `02_` to set order. The schema is set via `search_path`, so do not hard-code schema names in SQL.
- Do aggregation in SQL; exports are capped at 5,000 rows because the site ships them to every visitor.
- The website reads committed `outputs/*.json`, never the database, so it works even when the free Supabase project is paused.
- Status in `project.yaml`: `placeholder` (hidden on live site) → `draft` → `published`. Only `published` appears on the deployed site.
- Charts are declared in `project.yaml` (`line` or `bar`, with `x` and `y` columns; optional `series`, `y_format`, `annotation`, `highlight`, `horizontal`); no site code per project.
- The home page is an introduction card plus a library of project cards, all generated from `project.yaml` and `outputs/*.json`. At most one project may set `featured: true` (it then needs a `headline`, one sentence stating the finding, and at least one chart; `kpis`, up to 4, are optional for every project): it is listed first with a "Featured" label and its card text is the headline instead of the summary. KPIs (when a project has them) show at the top of that project's own page. KPI values are computed from `outputs/*.json` at build time; never type a number into the site or the headline without it existing in an output file.
- `python/checks.py` returns a `shared.quality.Checks`; `shared.cli run` writes the check count to `outputs/quality.json` (only when all pass, no timestamp) and the site shows "N checks passed". A failing run deletes the stale file.
- Personal details and the introduction (`name`, `role`, `headline`, `skills`, `bio`, `linkedin`, `github`, `email`) live in `site/src/data/profile.json`; leave a field empty to hide it (the LinkedIn/GitHub/Email buttons only appear when filled). Page copy is English by default (owner's instruction).
- Every number in a case study must come from an `outputs/*.json` or a query in the project; re-check after re-running.

## Before calling work done
Run ruff + pytest + `shared.cli check`; for site changes run `npm run build`. State what was actually run and what was not (for example DB steps that need `.env`).

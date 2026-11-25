# Home Page: Introduction + Project Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the featured-case-study home page with an introduction card followed by a library of project cards that each carry a build-time mini chart.

**Architecture:** Three pure helpers (`miniChart`, `orderProjects`, `introLinks`) hold all logic and are unit-tested; three Astro components (`MiniChart`, `ProjectCard`, `Intro`) only render their output; `index.astro` composes them; styles go into the existing `site.css`. No JS, no new dependency, no change to the data flow.

**Tech Stack:** Astro 7.4.11, plain CSS, Node `node --test`. Inline SVG for mini charts.

**Spec:** `docs/superpowers/specs/2026-11-24-landing-library-design.md` (builds on `2026-11-24-site-redesign-design.md`)

## Global Constraints
- Presentation layer only: do not edit `shared/`, `projects/`, SQL, `project.yaml` schema, `src/lib/projects.mjs`, `src/lib/format.mjs`, `src/lib/nav.mjs`, project/category/about pages, `Chart.astro`.
- No new dependency and no client-side JavaScript for the library. Mini charts are inline SVG rendered at build time using tokens (`--accent`, `--mute-mark`, `--rule`), so dark mode works.
- Page copy is English by default (`lang="en"`; owner's instruction, 2026-11-24). All new visible text (button labels, section heads, notices, the proposed `headline`) is English; no language switcher is built now. Numbers come only from `outputs/*.json`; never type a figure into a page.
- AGENTS.md design rules hold: cards `--surface` with 1px `--rule` border and 8px radius, no shadow, no gradients/icon cards/emoji, visible focus rings (not clipped), `prefers-reduced-motion` respected, light and dark.
- `profile.json` fields: new `headline` (string, falls back to `tagline`) and `skills` (string array, hidden when empty); `linkedin`, `github`, `email` buttons shown only when non-empty.
- Owner rule: do NOT `git commit` or push (repo has no commits; the owner commits at session end on request).
- Run commands from `site/` unless a path says otherwise; Git Bash on Windows. `npm run dev` allows one server per project (`npx astro dev stop` first).

## Review Focus
1. Zero published projects: intro still renders; library shows the existing "Case studies in progress" notice; no empty chips row. (Task 3 check)
2. Mini chart data that would produce `NaN` or a broken path: single point, all-equal values, `null`/empty/text values, numeric strings. (Task 1 tests)
3. Chart with `series`: only the first series (in file order) is drawn; rows missing the y value are skipped. (Task 1 tests)
4. Very long title, summary, skills list, or category name: wraps with no horizontal scroll at 390px and 1024px. (Task 3 check)
5. A project with no usable chart (draft with charts skipped, or all-text values): the card still renders, with no preview and no empty gap. (Task 1 and Task 3)

---

### Task 1: Mini chart geometry and component

**Files:**
- Create: `site/src/lib/minichart.mjs`
- Create: `site/test/minichart.test.mjs`
- Create: `site/src/components/MiniChart.astro`

**Interfaces:**
- Produces: `miniChart(chart: { type: 'line'|'bar', y: string, series?: string|null, rows: object[] }, opts?: { width?: number, height?: number, maxPoints?: number, maxBars?: number }): MiniShape` with defaults `width 200, height 40, maxPoints 24, maxBars 12`, where `MiniShape` is one of:
  - `{ kind: 'line', width, height, points: string }` (SVG `points` attribute, `"x,y x,y ..."`, numbers rounded to 1 decimal)
  - `{ kind: 'bar', width, height, bars: { x: number, y: number, width: number, height: number }[] }`
  - `{ kind: 'none' }`
- Produces: `<MiniChart chart={chart} />` component rendering the shape as an `<svg class="mini" aria-hidden="true">`, or nothing for `kind: 'none'`.

- [ ] **Step 1: Write the failing tests** in `site/test/minichart.test.mjs` (import `miniChart` from `../src/lib/minichart.mjs`):
  - `line: rising values give a polyline whose first point is lower on screen (larger y) than its last`; check `kind === 'line'`, `points` split into pairs, first pair's y > last pair's y, every coordinate finite and inside `0..width` / `0..height`.
  - `line: all-equal values draw a flat line in the vertical middle (no NaN)`: every y equals `height / 2`.
  - `line: a single usable value gives kind none`; `no rows gives kind none`.
  - `values: null, empty string and non-numeric text are skipped; numeric strings like "12" are used`: rows `[{y:1},{y:null},{y:''},{y:'abc'},{y:'3'},{y:5}]` give a line with 3 points.
  - `series: only the first series in file order is drawn`: rows alternating `{s:'New',y:1..}` and `{s:'Returning',y:100..}`; result has the point count of the `New` rows only and its y range reflects values 1..n (not 100s).
  - `thinning: more than maxPoints values are thinned evenly, keeping first and last`: 100 rising values, `maxPoints: 24` give exactly 24 points; first point x is 0-ish edge and last is the right edge.
  - `bar: heights are proportional to the value and capped at maxBars`: values `[10, 5, 0]` give bars whose heights are `[h, h/2, 0-or-min]`; 30 values with `maxBars: 12` give 12 bars; each bar's `y + height` equals the baseline.
  - `bar: a negative value gives kind none` (a bar preview would mislead).
  - `bar: zero usable values give kind none`; a single bar is allowed.
  - Assert on every shape that the stringified result contains neither `NaN` nor `Infinity`.

- [ ] **Step 2: Run and confirm failure.** Run: `npm test -- test/minichart.test.mjs`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement `miniChart` in `site/src/lib/minichart.mjs`.** Pure, no Astro imports. Usable value: `typeof v === 'number' && Number.isFinite(v)`, or a non-empty string that is `Number()`-finite (never coerce `null`, `''`, booleans). Rows with `series` set keep only rows whose `row[series]` equals the first row's. Line: evenly thin to `maxPoints` (always keep first and last), x spread across `0..width`, y scaled min..max into `3..height-3` (inverted), flat when min equals max. Bar: take up to `maxBars` values evenly, bar width `width / n` with a 2px gap, height `|v| / max * (height - 2)`, bottom-anchored at `height`. Return `{ kind: 'none' }` when the shape cannot be drawn honestly (rules in the tests above). A `type` other than `line` or `bar` uses the bar rules.

- [ ] **Step 4: Run the tests.** Run: `npm test -- test/minichart.test.mjs`. Expected: PASS.

- [ ] **Step 5: Create `MiniChart.astro`** taking `{ chart }`, calling `miniChart(chart)`, and rendering: for `line` a `<polyline>` (fill none, `stroke: var(--accent)`, width 1.6, round joins) plus a 3px end dot (`<circle>` at the last point); for `bar` one `<rect rx="2">` per bar filled `var(--accent)` with the last bar full colour and the earlier ones `opacity 0.55`; nothing for `none`. The `<svg>` has `viewBox="0 0 {width} {height}"`, `preserveAspectRatio="none"`, `class="mini"`, `aria-hidden="true"`, `focusable="false"`.

- [ ] **Step 6: Verify.** Run: `npm test`. Expected: all tests pass (existing 27 plus the new ones).

---

### Task 2: Home helpers and profile data

**Files:**
- Create: `site/src/lib/home.mjs`
- Create: `site/test/home.test.mjs`
- Modify: `site/src/data/profile.json`

**Interfaces:**
- Produces: `orderProjects(projects: { featured: boolean, category: string, slug: string }[]): typeof projects` (new array, input not mutated): featured first, then `category` ascending, then `slug` ascending.
- Produces: `introLinks(profile: { linkedin?: string, github?: string, email?: string }): { label: 'LinkedIn' | 'GitHub' | 'Email', href: string }[]` in that order, only entries whose trimmed value is non-empty; the email becomes `mailto:<trimmed email>`.
- Produces: profile fields `headline: string`, `skills: string[]`.

- [ ] **Step 1: Write the failing tests** in `site/test/home.test.mjs`:
  - `orderProjects: featured first, then category, then slug` with 4 projects including one featured in the last category; input array is unchanged afterwards.
  - `orderProjects: empty list gives empty list; no featured keeps category/slug order`.
  - `introLinks: empty or whitespace-only fields are hidden` (all empty gives `[]`).
  - `introLinks: all three, in LinkedIn, GitHub, Email order, with email as mailto:`.
  - `introLinks: trims whitespace around urls and the email`.

- [ ] **Step 2: Run and confirm failure.** Run: `npm test -- test/home.test.mjs`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement both functions in `site/src/lib/home.mjs`** (pure, no imports from Astro).

- [ ] **Step 4: Run the tests.** Run: `npm test -- test/home.test.mjs`. Expected: PASS.

- [ ] **Step 5: Add profile fields.** In `profile.json` add `"headline": "I turn raw tables into numbers a team can act on."` (taken from the existing bio sentence) and `"skills": ["SQL", "Python", "PostgreSQL", "BI"]` (the stack this repo actually uses). Both are proposals for the owner to review; say so in the final report. Leave `linkedin`, `github`, `email` empty.

- [ ] **Step 6: Verify.** Run: `npm test`. Expected: all pass.

---

### Task 3: Components, home page and styles

**Files:**
- Create: `site/src/components/Intro.astro`, `site/src/components/ProjectCard.astro`
- Modify: `site/src/pages/index.astro`, `site/src/styles/site.css`

**Interfaces:**
- Consumes: `orderProjects`, `introLinks` (Task 2); `MiniChart` (Task 1); `buildNav(projects, { current, href }).categories` from `src/lib/nav.mjs` for the chips; `url()` from `src/lib/site.mjs`; `titleCase` from `src/lib/projects.mjs`.
- Produces: `<Intro profile={profile} hasProjects={boolean} />`; `<ProjectCard project={project} />` where `project` is a loaded project (`meta`, `category`, `slug`, `status`, `featured`, `charts`).

- [ ] **Step 1: `Intro.astro`.** A card containing: `<h1>` = `profile.headline || profile.tagline`; a muted line with `profile.role`; skill chips from `profile.skills` (omit the row when empty); a button row: "View projects" (`href="#projects"`, primary, rendered only when `hasProjects`) then one secondary button per `introLinks(profile)` entry (external links get `rel="noopener"`).

- [ ] **Step 2: `ProjectCard.astro`.** A card whose whole surface is one link to `url('/p/<category>/<slug>/')` (the link wraps the card; card text stays in `--ink` / `--ink-2`): category label (`titleCase`) with a "Featured" label when `project.featured` and the existing status badge when `status !== 'published'`; title `meta.title`; summary `meta.summary`; `<MiniChart chart={project.charts[0]} />` only when the project has a first chart (no empty gap when it has none or the shape is `none`); tool tags from `meta.tools`.

- [ ] **Step 3: Rewrite `index.astro`.** `<Base current="home">`: `<Intro>`; then `<section id="projects">` with a section head "Projects" and the chips row (an "All" chip marked current, then one `<a class="chip">` per category from `buildNav(...).categories`, only when there is at least one category); then a `<div class="library">` of `ProjectCard`s from `orderProjects(getProjects())`. When there are no projects, render the existing empty notice (keep its current "Case studies in progress." text and explanation) in place of the grid and chips. Remove the now-unused imports (`Chart`, `KpiStrip`, `ProjectRow`, `pickFeatured`).

- [ ] **Step 4: Styles in `site.css`.** Intro card (padding 24px; `h1` already sized by the page-title rule; role line 14px `--ink-2`; chip row; button row with 8px gaps). `.btn` (primary: `--accent` background with text colour that passes 4.5:1 in both modes, use `--surface` for text in light and `--paper` in dark via a `--on-accent` approach only if the contrast test still passes; otherwise outline buttons) and `.btn-secondary` (1px `--rule` border, `--ink`). `.chip` rules (13px, 1px `--rule` border, 999px radius, current chip with the active-nav tint), `.library` as `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px` collapsing to one column under 720px, `.project-card` (surface card, hover tint, `:focus-visible` ring with `outline-offset: 2px` and no `overflow: hidden` on the card so the ring is not clipped), `.mini` (width 100%, height 40px, margin 10px 0), `.tag` (12px, `--ink-2`, `--paper` background, 4px radius), long text uses `overflow-wrap: anywhere`. Add a small test in `site/test/styles.test.mjs`: `.project-card:focus-visible` exists and its `outline-offset` is not negative-clipped (assert the rule exists with an `outline-offset`), written first and watched failing, following that file's `rule()` helper.

- [ ] **Step 5: Verify build and tests.** Run: `npm test && SHOW_UNPUBLISHED=1 npm run build`. Expected: pass. Then `grep -c 'class="project-card"' dist/index.html` prints the number of projects (1 with the placeholder).

- [ ] **Step 6: Verify visually and for the Review Focus cases.** With `npm run dev`, use `playwright-cli` (see AGENTS.md) to screenshot `/` at 1440, 1024 and 390px in light and dark, and run the overflow check (`document.documentElement.scrollWidth <= window.innerWidth`) at 390, 1024 and 1440. Then repeat against a temporary `PROJECTS_DIR` outside the repo (use the session scratchpad) containing: (a) zero projects, (b) one project with a very long title, summary and 12 tools, (c) five projects in three categories with one featured. Expected: intro always renders; (a) shows the notice and no chips; (b) wraps with no overflow; (c) shows the featured card first with the "Featured" label and chips for three categories. Look at every screenshot and report anything that looks wrong. Remove the temporary folder afterwards.

---

### Task 4: Docs and full verification

**Files:**
- Modify: `AGENTS.md`
- Verify: whole repo

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Update `AGENTS.md`.** In "Site design rules" add the home page structure (introduction card, library of `ProjectCard`s, chips link to category pages, mini charts from the first chart of each project via `site/src/lib/minichart.mjs`). In the Conventions bullet about home-page content, replace the text saying `featured: true` plus `headline` and up to 4 `kpis` drive the home page with: the featured project is shown first in the library with a "Featured" label; its `headline` and `kpis` are used on its project page, not on the home page; personal details and the introduction (`name`, `role`, `headline`, `skills`, links) live in `site/src/data/profile.json`, and empty fields are hidden. Also update the Layout/commands text only if it now names removed behaviour.

- [ ] **Step 2: Find leftovers.** Run from repo root a search for `pickFeatured`, `KpiStrip`, `ProjectRow` and `Featured case study` in `site/src`: `pickFeatured` and `ProjectRow` may remain only where still used (the category page uses `ProjectRow`; `pickFeatured` stays exported and tested). Remove dead imports only.

- [ ] **Step 3: Sub-path build.** Run: `MSYS_NO_PATHCONV=1 SITE_URL=https://example.github.io SITE_BASE=/data-portfolio SHOW_UNPUBLISHED=1 npm run build`, then `grep -o 'href="/[^"]*"' dist/index.html | sort -u`. Expected: every internal link starts with `/data-portfolio/` (the `#projects` anchor is not a path and is fine). Rebuild with default settings afterwards.

- [ ] **Step 4: Full checks.** From `site/`: `npm test && npm run build`. From repo root: `uv run ruff check . && uv run ruff format --check . && uv run pytest -q && uv run python -m shared.cli check`. Expected: all pass (DB tests skip without `DATABASE_URL`).

- [ ] **Step 5: Report.** State exactly what ran, list changed files, note nothing was committed, and list the open items for the owner: LinkedIn/GitHub/email are empty so those buttons are hidden, and the proposed `headline` and `skills` text need the owner's review.

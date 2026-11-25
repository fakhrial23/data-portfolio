# Site Redesign (calm Metabase-style dashboard) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the Astro portfolio site into a left-sidebar, white-card, muted-indigo dashboard look (light + dark), without touching the data pipeline or the JSON-driven page logic.

**Architecture:** Design tokens move to `site/src/styles/tokens.css` (testable for contrast), global layout/page rules move to `site/src/styles/site.css`, and `Base.astro` becomes markup plus a sidebar (`Sidebar.astro`) fed by a pure `buildNav()` function. Components (`KpiStrip`, `ProjectRow`, `Chart`) keep their props and change only markup/class names and the colour tokens they read.

**Tech Stack:** Astro 7.4.11, Observable Plot 0.6.19, `@fontsource/inter` 5.3.0 (exact), Node `node --test`, plain CSS. No Tailwind/shadcn.

**Spec:** `docs/superpowers/specs/2026-11-24-site-redesign-design.md`

## Global Constraints
- Presentation layer only: do not edit `shared/`, `projects/`, SQL, `project.yaml` schema, `src/lib/projects.mjs`, or `src/lib/format.mjs`.
- No new framework or UI library. Fonts: Inter via `@fontsource/inter` (exact version `5.3.0`); remove both `@fontsource/ibm-plex-*` packages.
- Palette anchors: page `#F9FAFB`, card `#FFFFFF`, hairline `#E5E7EB`, accent muted indigo `#2F4B7C`; hanko red `#C8372D` only for chart annotations. Cards: 8px radius, 1px border, no shadow. No gradients, glow, emoji, icons in nav.
- Light and dark modes both kept; dark tokens must exist identically in the `prefers-color-scheme` block and the `[data-theme='dark']` block.
- Chart rules from AGENTS.md stay: takeaway titles, 2px lines, surface-ring markers, bars <= 24px with 4px rounded data end, hairline grid, legend for 2+ series, tooltip, data table under every chart.
- Phone: sidebar collapses to a top bar with a no-JS `<details>` menu. Focus rings visible, transitions 150-250ms, `prefers-reduced-motion` respected.
- Owner rule: do NOT `git commit` or push. This repo has no commits yet and the owner commits at the end of a session on request. No plan step commits.
- Run commands from `site/` unless a path says otherwise; Git Bash on Windows. Never hand-type numbers into pages; content still comes from `outputs/*.json`.

## Review Focus
1. Zero published projects (no categories): sidebar must show only Home and About, no empty "Categories" label. (Task 2 test)
2. GitHub Pages sub-path (`SITE_BASE=/repo`): every sidebar link must include the base. (Task 2 test + Task 5 build check)
3. Dark mode in both forms (`prefers-color-scheme` and `data-theme='dark'`): same tokens, all text and marks pass contrast. (Task 1 test)
4. Long category names and many categories: sidebar text wraps or truncates with no horizontal page scroll at 390px and 1024px. (Task 4 overflow check)
5. Charts get narrower now that the sidebar takes width: resize redraw, no clipped axis labels or end labels at 390px, 1024px and 1440px. (Task 3/5 screenshots)

---

### Task 1: Tokens, Inter font, contrast gate

**Files:**
- Create: `site/src/styles/tokens.css`
- Create: `site/src/lib/contrast.mjs`
- Create: `site/test/tokens.test.mjs`
- Modify: `site/package.json` (via npm), `site/src/layouts/Base.astro` (font imports and token import only)

**Interfaces:**
- Produces: CSS custom properties on `:root`: `--paper --surface --ink --ink-2 --rule --baseline --mute-mark --accent --accent-text --hanko --series-1..--series-8 --font-sans --font-mono`, defined in three blocks: light `:root`, `@media (prefers-color-scheme: dark) { :root:where(:not([data-theme='light'])) {...} }`, and `:root[data-theme='dark']`.
- Produces: `contrast(fg: string, bg: string): number` in `contrast.mjs`: WCAG 2.x contrast ratio for `#rrggbb` strings, order-independent of lighter/darker.

- [ ] **Step 1: Write the failing test** `site/test/tokens.test.mjs`. It reads `src/styles/tokens.css`, extracts the three blocks into `{light, dark, darkAttr}` token maps, and asserts:
  - `contrast('#000000', '#ffffff')` is 21 (within 0.01) and `contrast('#777777', '#ffffff')` is about 4.48 (within 0.05).
  - For each of the three maps: `contrast(--ink, --paper) >= 7`; `--ink-2` and `--accent-text` against both `--paper` and `--surface` `>= 4.5`; `--hanko` against `--surface` `>= 4.5`; each `--series-1..8` against `--surface` `>= 3`; `--series-1` equals `--accent`.
  - `deepEqual(dark, darkAttr)` (the two dark blocks never drift).
  - All 8 series tokens present and distinct inside each map.

- [ ] **Step 2: Run and confirm it fails.** Run: `npm test -- test/tokens.test.mjs`. Expected: FAIL (missing `contrast.mjs` / `tokens.css`).

- [ ] **Step 3: Implement `contrast(fg, bg)` in `site/src/lib/contrast.mjs`** using WCAG relative luminance (sRGB linearisation, 0.2126/0.7152/0.0722), ratio `(L1 + 0.05) / (L2 + 0.05)` with `L1` the lighter.

- [ ] **Step 4: Create `site/src/styles/tokens.css`** with starting values below (the contrast test and the palette validator in Step 7 may force small hue adjustments; keep `--series-1 = --accent`, keep the ordering of hue families):
  - Light: `--paper #F9FAFB; --surface #FFFFFF; --ink #111827; --ink-2 #4B5563; --rule #E5E7EB; --baseline #D1D5DB; --mute-mark #C4CAD4; --accent #2F4B7C; --accent-text #2F4B7C; --hanko #C8372D;` series 1-8: `#2F4B7C #D9822B #3E8E7E #8A6FB5 #B94A6B #6B8E3D #7C7F86 #A5472F` (indigo, ochre, teal, wisteria, rose, moss, grey, rust).
  - Dark: `--paper #0F1115; --surface #171A21; --ink #E7E9EE; --ink-2 #A9AFBB; --rule #262A33; --baseline #343945; --mute-mark #3B4150; --accent #8FA9DC; --accent-text #9DB4E3; --hanko #E5675D;` series 1-8: `#8FA9DC #E39A4A #5DB3A1 #B39BDB #D9748F #92B65F #9AA0AB #D9775C`.
  - `--font-sans: 'Inter', 'Yu Gothic UI', 'Segoe UI', system-ui, sans-serif; --font-mono: ui-monospace, 'Cascadia Mono', Consolas, monospace;` plus `color-scheme` per mode.

- [ ] **Step 5: Swap fonts.** Run: `npm uninstall @fontsource/ibm-plex-sans @fontsource/ibm-plex-mono && npm install --save-exact @fontsource/inter@5.3.0`. In `Base.astro` replace the five IBM Plex imports with `@fontsource/inter/latin-400.css`, `latin-500.css`, `latin-600.css` and `import '../styles/tokens.css';`, and delete the old `:root` token blocks from its `<style>`. Do not set tabular numbers on `body`; later tasks apply `font-variant-numeric: tabular-nums` only to `.kpi-value`, tables and chart text.

- [ ] **Step 6: Run the tests.** Run: `npm test`. Expected: all pass, including the new token tests (existing 5 tests still pass). If a contrast assertion fails, adjust that hex in `tokens.css` (not the thresholds).

- [ ] **Step 7: Validate the series palette.** Load the `dataviz` skill and run its `validate_palette.js` against the 8 light and 8 dark series colours on `--surface` (follow the skill's instructions for invocation). Expected: passes in both modes; if not, adjust the failing hues (never series 1) and re-run Step 6 and this step. Paste the validator output into the final report. If the skill's script cannot be found or run, say so plainly in the final report and rely only on the contrast test; do not claim the palette was validated.

---

### Task 2: Navigation model and sidebar shell

**Files:**
- Create: `site/src/lib/nav.mjs`
- Create: `site/test/nav.test.mjs`
- Create: `site/src/components/Sidebar.astro`
- Create: `site/src/styles/site.css`
- Modify: `site/src/layouts/Base.astro`, `site/src/pages/index.astro`, `site/src/pages/about.astro`, `site/src/pages/c/[category].astro`, `site/src/pages/p/[category]/[slug].astro`

**Interfaces:**
- Consumes: `groupByCategory(projects)` and `titleCase(slug)` from `src/lib/projects.mjs`; `url()` from `src/lib/site.mjs`.
- Produces: `buildNav(projects: Project[], opts: { current: string, href: (path: string) => string }): { home: NavItem, categories: NavItem[], about: NavItem }` where `NavItem = { label: string, href: string, active: boolean }`. `current` is `'home'`, `'about'`, or `` `category:${slug}` ``. Categories sorted alphabetically by slug, labels via `titleCase`, href `href('/c/<slug>/')`; home `href('/')`; about `href('/about/')`.
- Produces: `Base.astro` prop `current` now takes those same three forms. Pages pass: index `'home'`, about `'about'`, category page `` `category:${category}` ``, project page `` `category:${category}` ``.

- [ ] **Step 1: Write the failing tests** in `site/test/nav.test.mjs`:
  - `buildNav([], { current: 'home', href: (p) => p })` returns `categories` of length 0, `home.active === true`, `about.active === false`.
  - Two projects in categories `retail` and `fintech` give categories `[Fintech, Retail]` with hrefs `/c/fintech/`, `/c/retail/`; `current: 'category:retail'` marks only Retail active and `home.active === false`.
  - Two projects in the same category yield one category entry.
  - Sub-path: with `href: (p) => '/repo' + p`, every returned href starts with `/repo/`.
  - A category slug with hyphens (`consumer-credit`) gets label `Consumer Credit`.

- [ ] **Step 2: Run and confirm failure.** Run: `npm test -- test/nav.test.mjs`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement `buildNav` in `site/src/lib/nav.mjs`** (pure, no Astro imports; uses `groupByCategory` and `titleCase`).

- [ ] **Step 4: Run the tests.** Run: `npm test -- test/nav.test.mjs`. Expected: PASS.

- [ ] **Step 5: Create `Sidebar.astro`** taking props `{ nav, profile }` and rendering, from one `nav` object, two forms: `<aside class="sidebar">` (name, role, link list: Home, a "Categories" label plus links only when `nav.categories.length > 0`, About, and the "All datasets are public..." footnote) and `<header class="topbar">` (name plus a `<details class="menu"><summary>Menu</summary>` with the same links). Active link gets `aria-current="page"`. Both are inside `<nav aria-label="Main">`-labelled regions without duplicating landmark labels (the topbar nav is `aria-label="Main (mobile)"`).

- [ ] **Step 6: Create `site/src/styles/site.css`** by moving the global rules out of `Base.astro`'s `<style is:global>` and rewriting the shell: `.shell` is a grid `232px minmax(0, 1fr)` from 860px up (sidebar sticky, full height, right hairline, `--surface` background; main on `--paper` with `max-width: 1040px` content and 32px padding); below 860px the sidebar is `display: none` and `.topbar` shows. Nav link: 14px, `--ink-2`, 6px/10px padding, 6px radius, hover `--paper`-tinted background, active background `color-mix(in srgb, var(--accent) 10%, transparent)` with `--accent-text` and weight 600. Visible focus ring `2px solid var(--accent-text)`, transitions 150ms on `background-color` and `color`, wrapped in `@media (prefers-reduced-motion: no-preference)`. Body 15px/1.6 Inter on `--paper`. Keep the remaining old rules as they are for now; Tasks 3 and 4 rewrite them.

- [ ] **Step 7: Rewrite `Base.astro`** to: import `site.css`, call `getProjects()` and `buildNav(...)` with `href: url`, wrap `<Sidebar>` and `<main><slot /></main>` in `<div class="shell">`, remove the old header/footer markup and the old `<style>` block. Update the four pages' `current` values as listed under Interfaces.

- [ ] **Step 8: Verify.** Run: `npm test` (all pass) then `npm run build`. Expected: build succeeds, and `grep -c "Categories" dist/index.html` prints `1` when a published project exists or `0` when none do (placeholder-only builds: `0`).

---

### Task 3: Cards: KPIs, project rows, chart figures, chart tokens

**Files:**
- Modify: `site/src/components/KpiStrip.astro`, `site/src/components/ProjectRow.astro`, `site/src/components/Chart.astro`, `site/src/styles/site.css`

**Interfaces:**
- Consumes: tokens from Task 1 (including `--hanko`).
- Produces: class names `kpis` (grid of cards), `kpi`, `kpi-label`, `kpi-value`, `kpi-note`; `rows` (one card) containing `row` links; `chart-figure` (a card). Component props are unchanged.

- [ ] **Step 1: KPI cards.** In `KpiStrip.astro` keep the markup and props. In `site.css` restyle `.kpis` as `display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px`, `.kpi` as a card (`--surface`, 1px `--rule` border, 8px radius, 16px 18px padding), `.kpi-label` 13px `--ink-2` (no uppercase mono), `.kpi-value` `clamp(1.6rem, 3vw, 2rem)` weight 600 with `font-variant-numeric: tabular-nums`, `.kpi-note` 13px `--ink-2`.

- [ ] **Step 2: Project rows.** Restyle `.rows` as a single card (`--surface`, 1px `--rule` border, 8px radius, `overflow: hidden`), `.row` separated by 1px `--rule` lines, grid `120px 1fr auto` with 16px gaps (single column under 720px), hover background `color-mix(in srgb, var(--ink) 3%, transparent)`, category in 13px `--ink-2`, title 15px weight 600, summary 14px `--ink-2`, meta 13px `--ink-2`. `.badge` becomes a 12px pill-less label: 1px `--rule` border, 4px radius, `--ink-2` text.

- [ ] **Step 3: Chart figure as card.** `.chart-figure` becomes a card (padding 20px, margin-bottom 16px); `.chart-title` 16px weight 600; `.chart-caption` 14px `--ink-2`; data-table text uses `--font-sans` with tabular numbers and 13px.

- [ ] **Step 4: Chart.astro token changes only.** In `tokens(el)` add `hanko: get('--hanko')`; change the annotation `Plot.text` fill from `t.ink` to `t.hanko` and add a small annotation dot (`Plot.dot([annotated], { x, y, r: 5, fill: t.hanko, stroke: t.surface, strokeWidth: 2 })`) when an annotation exists. Leave every other mark, size and rule untouched. The `ResizeObserver` and dark-mode `matchMedia` redraw stay as they are.

- [ ] **Step 5: Verify.** Run: `npm test && npm run build`. Expected: pass. Run `npm run dev`, open `http://localhost:4321/`, and take screenshots at 1440px, 1024px, 390px (see Task 5 Step 3 for the screenshot method). Expected: KPI cards, row card, chart card render with no clipped chart labels at 1024px and 390px.

---

### Task 4: Page layouts: home, category, project, about, prose

**Files:**
- Modify: `site/src/styles/site.css`, `site/src/pages/index.astro`, `site/src/pages/about.astro`, `site/src/pages/c/[category].astro`, `site/src/pages/p/[category]/[slug].astro`

**Interfaces:**
- Consumes: classes from Tasks 2 and 3. No prop or data changes.

- [ ] **Step 1: Page headings.** Metabase-scale titles: `h1` `clamp(1.5rem, 2.6vw, 1.875rem)`, weight 600, line-height 1.25, `max-width: 32ch`, letter-spacing -0.01em; `.lede` 16px `--ink-2`; `.eyebrow` becomes 13px `--ink-2` (no uppercase mono, no tracking) and is rendered as a breadcrumb line. Section heads (`.section-head h2`) 14px weight 600 `--ink`. Keep copy and structure of the four pages.

- [ ] **Step 2: Project page.** The `.aside` Evidence/Contents/Reproduce sections become cards (same card style) stacked with 16px gap, sticky at `top: 24px` from 1100px up; `.code` blocks use `--font-mono`, 13px, `--paper` background, 1px `--rule` border, 6px radius. `.prose` max width 68ch, h2 with top hairline and 40px top spacing, tables with `--rule` row lines and tabular numbers. The main column and aside layout switches to two columns only when the main area is wide enough (use the existing `min-width` breakpoint raised so it never starts before the sidebar plus 1040px content fits).

- [ ] **Step 3: About page and empty state.** `.about-body p` 16px/1.7, `max-width: 62ch`; `.links` as plain 14px links separated by 24px; `.empty` as a card with dashed `--baseline` border; `.evidence-line` 13px `--ink-2`; `.cta` a 14px weight 600 `--accent-text` link.

- [ ] **Step 4: Overflow handling.** Add `overflow-wrap: anywhere` to sidebar link labels and `.row-title`, `min-width: 0` on grid children, and `.scroll`-style `overflow-x: auto` around any table that can exceed the card (`.prose table` wrapper is not available in markdown output, so set `display: block; overflow-x: auto; max-width: 100%` on `.prose table`).

- [ ] **Step 5: Verify.** Run: `npm test && npm run build`. Expected: pass. Then run an overflow check at 390px and 1024px for `/`, `/about/`, `/c/retail/`, and the placeholder project page: in the browser, `document.documentElement.scrollWidth <= window.innerWidth` must be true on each. To exercise Review Focus item 4, temporarily add a long-named dummy category folder under a temp copy of `projects/` via `PROJECTS_DIR=<temp>` (never in the real `projects/`) with a `project.yaml` whose `status: draft` and run the dev server against it, then remove the temp folder.

---

### Task 5: Docs, leftovers, full verification

**Files:**
- Modify: `AGENTS.md` (the "Site design rules" section), `README.md` / `CONTEXT.md` / `docs/ADDING_A_PROJECT.md` only where they mention the old look
- Verify: whole repo

**Interfaces:**
- Consumes: everything above. Produces nothing new.

- [ ] **Step 1: Find leftovers.** Run from repo root: `grep -rniE "ibm plex|orange|accent-text|--series-1.*eb6834|top nav|Work</a>" --include=*.md --include=*.astro --include=*.css --include=*.mjs --include=*.json site/src site/package.json AGENTS.md README.md CONTEXT.md docs/ADDING_A_PROJECT.md`. Fix every real reference to the old design (some `--accent-text` hits are valid). Expected afterwards: no mention of IBM Plex or the orange palette.

- [ ] **Step 2: Rewrite the "Site design rules" section of `AGENTS.md`** to describe the new look: tokens in `site/src/styles/tokens.css` (paper/surface/hairline, muted indigo accent, 8 validated series colours in light and dark, `--hanko` for annotations only), global rules in `site/src/styles/site.css`, Inter for text and tabular numbers, system mono for code, sidebar shell with `buildNav`, 8px cards with 1px border and no shadow, no gradients/shadows/icon cards/emoji, the unchanged chart rules, "re-validate with dataviz `validate_palette.js` before changing any series colour", and the contrast test in `site/test/tokens.test.mjs`. Update the Layout block line for `site/` if it needs the new folders (`styles/`).

- [ ] **Step 3: Screenshots.** With `npm run dev` running, use `playwright-cli` (or `npx playwright@latest` if it is not installed) to capture `/`, `/about/` and a project page at 1440px, 1024px and 390px, each in light and dark (`colorScheme: 'dark'`), saved under the session scratchpad (not the repo). Look at each image: sidebar or top bar present, no clipped text, charts readable, hanko annotation visible, dark tokens applied. Report anything that looks wrong rather than ignoring it.

- [ ] **Step 4: Sub-path build.** Run: `MSYS_NO_PATHCONV=1 SITE_URL=https://example.github.io SITE_BASE=/data-portfolio npm run build`, then `grep -o 'href="/[^"]*"' dist/index.html | sort -u`. Expected: every internal link starts with `/data-portfolio/`. Then rebuild without those variables so `dist` is the default build.

- [ ] **Step 5: Full checks.** From repo root: `uv run ruff check . && uv run ruff format --check . && uv run pytest && uv run python -m shared.cli check`; from `site/`: `npm test && npm run build`. Expected: all pass (DB tests skip without `DATABASE_URL`). Re-run the palette validation from Task 1 Step 7 and include its output.

- [ ] **Step 6: Report.** State exactly what ran and what did not (DB steps need `.env`), list the files changed, and note that nothing was committed. Mention the open item: six installed skills (`brand`, `design`, `banner-design`, `slides`, `design-system`, `ui-styling`) are still present in `.claude/skills/` pending the owner's answer.

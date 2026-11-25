# Site redesign: calm, Metabase-style dashboard look (design)

Status: draft for owner approval, 2026-11-24. Scope: the `site/` presentation layer only.

## Intent and why
The owner wants the portfolio website to look minimal, clean and Japanese-calm, and to feel like Metabase (a real dashboard, not a landing page). The site is for LinkedIn and job applications, so it should read as the work of a BI analyst. The owner chose the "B / Metabase-like" mockup from three directions (Washi, Metabase-like, Ma). The owner did not state a further reason for leaving the current IBM Plex orange/ink design; do not assume one.

## Goals
- Left sidebar (Home, categories from `projects/`, About) and a main area of white cards with 1px hairline borders, on a very light neutral background.
- Quiet palette: one muted indigo accent (around `#2F4B7C`), neutral greys, generous whitespace ("ma"). The Japanese feel comes from restraint, spacing and colour, not from Japanese typefaces or ornament.
- Works at desktop, 390px phone width, and in dark mode (light + dark are kept).
- Charts stay readable: the chart rules in AGENTS.md (takeaway titles, hairline grid, tooltip, data table under every chart, legend for 2+ series) are kept.

## Non-goals
- No change to the data pipeline, SQL, `project.yaml` schema, or what the site reads.
- No new framework: no Tailwind, shadcn or component library (AGENTS.md "keep it simple").
- No new pages or features. Content and numbers still come only from `outputs/*.json`.

## Anti-goals (a failure even if it builds)
- A generic SaaS-template look: gradients, glow, glass, shadows, icon cards, emoji, stock marketing copy.
- Chart colours that fail contrast or cannot be told apart in light or dark mode.
- The skill catalog's suggestions applied wholesale; they are filtered against these goals.

## Constraints
- Reuse the existing structure: tokens in `site/src/layouts/Base.astro`; components `Chart.astro`, `KpiStrip.astro`, `ProjectRow.astro`; pages `index`, `c/[category]`, `p/[category]/[slug]`, `about`.
- Existing tests (`site/test`) and `npm run build` must pass. UI changes are verified with screenshots (desktop, 390px, dark) plus an overflow check.
- Public repo: no employer data. Mockup content is fake; real pages keep real data only.

## Approaches considered
Look (owner chose): **B, Metabase-like**. Washi (editorial, serif headings) was the calmest and Ma (very sparse) the most minimal; both feel less like a dashboard. B is denser than A and C.

How to build it:
1. **Restyle in place (chosen).** Change tokens and the three components, add a sidebar to `Base.astro`. Smallest change, keeps all tests and the JSON-driven pages.
2. Add Tailwind/shadcn via the installed `ui-styling` skill. Rejected: new framework, against AGENTS.md, and more to maintain for a small static site.
3. Rewrite the site. Rejected: nothing wrong with the data layer, and it would discard tested code.

## Decisions (my calls, for the owner to correct)
- **Font:** Inter (self-hosted via `@fontsource`, like today), with Yu Gothic / system fallbacks; tabular figures for numbers. Replaces IBM Plex Sans/Mono. Reason: content is Indonesian/English, so Japanese glyph files (Noto Sans JP) would be large for no visible gain.
- **Palette:** background `#F9FAFB`, cards `#FFFFFF`, hairline `#E5E7EB`, text near-black, accent muted indigo. A tiny vermilion (hanko red) is used only for a highlighted data point or annotation, nowhere else. Dark mode gets matching tokens.
- **Chart series colours:** indigo first, then a muted validated set. The exact hues must be re-validated with the dataviz skill's `validate_palette.js` in both modes before use; AGENTS.md currently forbids reordering or adding hues without that.
- **Navigation on phone:** the sidebar collapses to a top bar with a no-JS `<details>` menu.
- **Cards:** 8px radius, 1px border, no shadow. No icons in the nav.
- **AGENTS.md:** the "Site design rules" section is rewritten to describe the new look so the next session follows it.

## Left to the builder
Exact spacing scale, type sizes, hover/focus states (visible focus rings, 150-250ms transitions, reduced-motion respected), sidebar width, and how the KPI cards and project rows look inside the grid.

## Definition of done
`npm run build` and `npm test` pass; ruff, pytest and `shared.cli check` unaffected; screenshots at desktop, 390px and dark with no horizontal overflow; palette validation output shown; AGENTS.md updated; nothing committed or pushed unless the owner asks.

## Open item for the owner
The skill install added 7 skills to `.claude/skills/`. Only `ui-ux-pro-max` is needed for this work; the others (`brand`, `design`, `banner-design`, `slides`, `design-system`, `ui-styling`) can be removed.

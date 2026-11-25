# Home page: introduction + project library (design)

Status: draft for owner approval, 2026-11-24. Scope: the home page of `site/` and the data it reads. Builds on `2026-11-24-site-redesign-design.md` (sidebar + cards look).

## Intent and why
Recruiters will open the site from the owner's LinkedIn profile. The owner wants them to land on a short introduction and then see the owner's projects, with as few clicks as possible. Today the home page is one featured case study (headline, KPIs, one chart) with a plain project list underneath, and there is no single place that shows all projects. The owner chose approach B (one page: introduction on top, library below) and mockup 1 ("card with mini charts").

## Goals
- Home = an introduction card, then a "Projects" library of cards, one per published project.
- Introduction card: one-sentence headline, optional tool chips, buttons: "View projects" (scrolls to the library, always shown), LinkedIn and Email (each shown only when set in `profile.json`).
- Library card: category, title, one-line summary, a mini chart preview computed from that project's own output JSON, tool tags, link to the case study. A "Featured" label and first position for the project with `featured: true`.
- Category chips above the library: "All" (current) plus one chip per category, each linking to the existing category page.
- Works at desktop, 1024px and 390px (grid goes from 2 columns to 1), light and dark, with the existing sidebar.

## Non-goals
- No separate `/projects/` page now (split later when the library outgrows one page).
- No client-side filtering or other JavaScript for the library.
- No change to the pipeline, `project.yaml` schema, project pages, category pages, or About page.
- Not a full-width hero without the sidebar (rejected option C).

## Anti-goals
- Numbers or claims typed into the page: the mini charts and any KPI come only from `outputs/*.json`.
- A busy home: no icon cards, gradients, carousels or marketing copy.
- A broken look with 0, 1 or many projects.

## Constraints
- Presentation layer only; keep the AGENTS.md design rules (tokens, cards, no shadows) and chart rules.
- Page copy stays English like the rest of the site (`lang="en"`, `profile.json` is English).
- Mini charts are inline SVG rendered at build time (no JS). Colours come from the tokens (`--accent`, `--mute-mark`), so dark mode works.
- Public repo: example text uses the placeholder project only; owner's real LinkedIn/email are the owner's to supply.

## Approaches considered
Layout (owner chose): **B, one page** (introduction then library). A (separate `/` and `/projects/`) adds a click and looks empty with 1-2 projects; C (full-width hero) mixes two looks and costs the most.
Look (owner chose): **mockup 1**, cards with mini-chart previews. Rejected: plain text + rows (no preview to entice a click) and one big featured project (library feels small until there are many projects).
How to build it:
1. **Server-rendered cards and inline-SVG mini charts from existing JSON (chosen).** No new dependency, no JS, same data flow as today.
2. Render mini charts with Observable Plot in the browser. Rejected: ships JS per card for a 40px picture.
3. Pre-generate thumbnail images in Python. Rejected: extra pipeline step and stale-file risk (AGENTS.md: the site reads committed `outputs/*.json` only).

## Decisions (my calls, for the owner to correct)
- **Profile fields:** `site/src/data/profile.json` gets `headline` (string, falls back to `tagline`) and `skills` (array of strings, hidden when empty). `linkedin` and `email` already exist; `github` too (shown as a third button when set).
- **Featured:** `pickFeatured` stays. The featured project is shown first in the library with a "Featured" label. Its `headline` and KPIs are no longer shown on the home page (they stay on its project page).
- **Mini chart source:** the project's first chart. Line charts draw a polyline of the y values; bar charts (horizontal or vertical) draw up to 12 small vertical bars. For a chart with `series`, draw only the first series (in file order). At most 24 points (evenly thinned), non-numeric values skipped; 0 usable values draws no preview (the card still shows).
- **Category chips are links** to the existing `/c/<slug>/` pages (so no filtering JS); "All" is the current state on Home.
- **Order:** featured first, then by category, then by slug. Draft/placeholder projects show only where they already do (dev, or `SHOW_UNPUBLISHED=1`), with the existing status badge.
- **Empty state:** with no published project the library shows the existing "Case studies in progress" notice instead of cards.
- **Anchor:** the "View projects" button links to `#projects`.

## Left to the builder
Exact spacing and sizes, mini-chart dimensions and stroke, card hover/focus styling (visible focus ring that is not clipped), how chips wrap on narrow screens, and tests for the pure helpers.

## Definition of done
`npm test` and `npm run build` pass; pure helpers (mini-chart geometry, project ordering) have tests for empty, single-point, flat and non-numeric data; screenshots at 1440/1024/390px light and dark; overflow check true; with 0, 1 and several projects the home page looks right; AGENTS.md updated; nothing committed.

## Open item for the owner (does not block the build)
`profile.json` has no LinkedIn, GitHub or email yet, so those buttons stay hidden until the owner supplies the links. The owner should also review the `headline` and `skills` text, since it is their introduction.

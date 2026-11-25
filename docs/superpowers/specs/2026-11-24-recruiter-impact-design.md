# Recruiter impact: link preview, meaningful card previews, "at a glance" (design)

Status: approved by the owner ("oke gas") after the UI audit proposal, 2026-11-24. Scope: three items from audit priority 1. Item 4 (a sharper headline) needs the owner's own words and is not built.

## Intent and why
Recruiters arrive from LinkedIn and decide in seconds. The audit found: (1) no social-preview metadata, so a shared link shows a bare card; (2) the card's mini chart is an unlabeled line that says nothing; (3) the introduction card is half empty and offers no proof.

## Goals
1. **Social preview:** Open Graph + Twitter tags on every page (title, description, site name, type, url, image, `summary_large_image`), a canonical link, and a 1200x630 `og.png`.
2. **Meaningful preview on each project card:** under the mini chart, the chart's takeaway title as a caption, and above it one number derived from the same data (line: change from first to last point, e.g. `+60.0%` with its period; bars: the leading category and its value).
3. **"At a glance" panel** on the right of the introduction card with facts counted from the build data: published projects, data checks passed (sum of `quality.passed`), public datasets (distinct dataset names). A fact with 0 is hidden; with no facts the panel is hidden and the card keeps its single column.

## Non-goals
- No new dependency, no build-time image generation, no JavaScript.
- No change to the pipeline, `project.yaml` schema, `shared/`, or the project/category/about page content.
- Not changing the headline wording (owner's text).

## Anti-goals
- A number that is not computed from `outputs/*.json` / project data. A broken or relative-URL `og:image` (LinkedIn needs absolute URLs). A stat that misleads (change from a zero start, text values, one point).

## Constraints
- AGENTS.md design rules and the existing token system, light and dark.
- Absolute URLs need `SITE_URL` (already used by the GitHub Pages build); `SITE_BASE` must be included in the image/page URLs. Without `SITE_URL` (local dev) the url/image tags are omitted rather than emitted wrong.
- Page copy English. Pure logic in tested modules; no number typed into a page.

## Approaches considered
- Social image: **static `public/og.png`, rendered once from a small HTML template with the browser** (chosen: no dependency, reproducible). Rejected: generating per page at build time with satori/resvg (new dependencies for a personal site) and an SVG (LinkedIn does not render SVG previews).
- Card number: **derive from the chart's own rows** (chosen, honest and automatic). Rejected: a new `project.yaml` field to type the number (it could drift from the data, against AGENTS.md).
- At-a-glance facts: **counts from loaded projects** (chosen). Rejected: typed claims such as "N years of experience".

## Decisions (my calls)
- New pure modules: `src/lib/seo.mjs` (`socialMeta`), `src/lib/cardstat.mjs` (`cardStat`), `glanceFacts` added to `src/lib/home.mjs`.
- Card stat rules: line charts use the first series with a name (same rule as `miniChart`), need at least 2 numeric values and a non-zero first value; the period is the first and last x labels (ISO dates shown as `Jan 2025`). Bar charts show the largest value and its x label. Numbers are formatted with the existing `formatValue` (`y_format`, default compact). Otherwise no stat (the card still shows the preview and caption).
- `og:description` falls back to `profile.tagline`; descriptions are cut at 200 characters.
- The OG image shows name, role, headline and the tool chips; it is a snapshot of `profile.json` and must be re-rendered when those change (documented in AGENTS.md). Template lives in `site/tools/og-card.template.html` (rendered by `site/tools/og-card.mjs`).

**Amended after the independent review (same day):** the card number follows stricter rules than first written (no number from a zero/negative start or a change above 1000%; a `y_format: percent` chart shows percentage points; the note names the series on multi-series charts; line rows with ISO dates are read oldest-first; no number for bar charts with more than 12 bars or an unformattable currency); dataset names are counted case-insensitively; the glance panel sits beside the text only from a 1180px viewport (the 232px sidebar and padding take the rest) and below the text otherwise; `shared/projects.py` requires a 3-letter `currency` code. See AGENTS.md for the current rules.
- Theme colour meta (`theme-color`) is added for light and dark.

## Left to the builder
Exact spacing/sizes of the glance panel and caption, truncation of long captions (clamp to 2 lines), wording of period notes.

## Definition of done
`npm test` and `npm run build` pass; unit tests for `socialMeta` (with/without site, base path, truncation), `cardStat` (line, bars, series, zero start, one point, text, dates) and `glanceFacts` (0, several projects, no quality file, duplicate dataset names); built HTML contains the tags with absolute URLs under a `SITE_URL`+`SITE_BASE` build and omits url/image without `SITE_URL`; `og.png` is 1200x630 and under 300 kB and looks right; screenshots at 1440/1024/390 light and dark, no overflow; AGENTS.md updated; nothing committed.

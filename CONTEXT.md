# Context: glossary and analysis standards

Shared definitions so every project reads consistently. Project-specific definitions go in that project's `AGENTS.md`; if a project redefines a term below, say so there.

## Glossary
| Term | Meaning here |
|---|---|
| Project | One end-to-end analysis in `projects/<category>/<slug>/` |
| Category | Business domain folder (`retail`, `fintech`, ...); becomes a section of the website |
| Raw layer | Source files loaded 1:1 as text tables (`raw_*`), never edited |
| Staging (`01_staging`) | Typed, renamed, deduplicated version of each raw table, one staging table per raw table |
| Mart (`02_marts`) | Analysis-ready tables (facts `fct_*`, dimensions `dim_*`) |
| Analysis query (`03_analysis`) | One SQL file per chart or table; its result is exported to JSON |
| Grain | What one row of a table represents; state it for every fact table |
| Placeholder | Fake-number project used only to test tooling; hidden on the live site |

## Metric definitions (defaults; override per project and say why)
| Metric | Default definition |
|---|---|
| Revenue / GMV | Sum of item price paid by the customer, excluding freight, for non-cancelled orders; state the date field used |
| Orders | Distinct order ids, excluding cancelled/unavailable |
| AOV (average order value) | Revenue ÷ orders |
| Repeat purchase rate | Customers with ≥2 orders ÷ customers with ≥1 order in the same period |
| Cohort retention | Share of a first-order-month cohort that orders again in month N |
| On-time delivery | Delivered date ≤ promised date |
| Default rate (credit) | Accounts that missed payment in the observation window ÷ accounts, state the window |
| Approval rate | Applications approved ÷ applications |

## Writing standard for case studies
- Audience: a hiring manager or senior analyst reading for 2-5 minutes. Plain English, no unexplained jargon.
- Lead with the decision and the answer, then the evidence.
- Every finding: **what we saw (with a number) → why it matters (impact) → what to do (action)**.
- State limitations and assumptions that change the numbers. Never claim causation from correlation.
- Round for reading (e.g. 12.3%), keep exact values in the JSON.

## Chart standard
- Title states the takeaway ("Late deliveries halve repeat purchases"), not the field names.
- Start bar axes at zero; label units; no more than ~7 categories per chart (group the rest as "Other").
- One message per chart.
- Show the key numbers as a KPI strip (max 4) above the charts; the featured project's headline states the finding in one sentence (it is the text of its card on the home page) and every number in it must be traceable to an output file. The first chart of each project is also its preview on the home page, so make it the one that tells the story.
- Single-series charts use the accent colour (or accent one bar and grey the rest); more than one series uses the fixed series order and a legend.

## Data handling
- Public data only; record source URL and license in `project.yaml`. Respect license terms (for example non-commercial) in how the project is described.
- Personal data in public datasets stays out of outputs: aggregate, do not publish row-level records.

# Theme toggle (design)

Status: approved by the owner's request, 2026-11-24 ("tambahkan tombol ganti tema", after the proposal "in the sidebar, remembers the visitor's choice"). Scope: a light/dark switch for `site/`.

## Intent and why
The site follows the visitor's OS/browser colour scheme and has no way to override it. The owner noticed dark mode appear without a way to change it. A visitor (typically a recruiter) should be able to pick Light or Dark, and have the choice remembered.

## Goals
- A small segmented control with three buttons: **Auto** (follow the system, the default), **Light**, **Dark**. The active one has `aria-pressed="true"`.
- Placed at the bottom of the sidebar (above the datasets note) and inside the phone menu dropdown.
- The choice is saved in `localStorage` and applied before first paint, so a returning visitor never sees a flash of the wrong theme.
- Charts redraw in the new colours immediately (they read tokens at draw time).
- Works with the existing token blocks: `data-theme='light'` / `'dark'` on `<html>`; Auto means no attribute.

## Non-goals
- No new colours or tokens; no per-page themes; no server-side anything.
- No change when JavaScript is off: the control stays hidden and the site keeps following the OS setting.

## Anti-goals
- A flash of the wrong theme on load. A saved but unreadable/invalid value breaking the page. An error in private browsing (storage blocked). A control whose focus ring is clipped.

## Constraints
- AGENTS.md design rules: 8px-radius surfaces, 1px `--rule` borders, no icons/emoji, visible focus, `prefers-reduced-motion` respected, light and dark.
- Logic in a pure, tested module `site/src/lib/theme.mjs`; the pre-paint snippet has a single source of truth there (injected into `<head>` with `set:html`), and is tested by evaluating it against fake `document`/`localStorage` objects.
- Storage key `theme`, values `light` | `dark`; Auto removes the key. Anything else is treated as Auto.

## Approaches considered
1. **Three-button segmented control (chosen).** Unambiguous, accessible (`aria-pressed`), lets the visitor return to Auto.
2. Single button that flips light/dark. Simpler, but a visitor can never go back to "follow my system" and the label has to guess the current theme.
3. Icon-only sun/moon button. Rejected: AGENTS.md forbids nav icons, and icon-only controls need extra labelling.

## Decisions (my calls)
- Buttons are real `<button type="button">` elements in a `role="group" aria-label="Theme"` container; the control is rendered `hidden` and un-hidden by script (so no-JS visitors see nothing broken).
- Both copies of the control (sidebar and phone menu) stay in sync: one script wires every `.theme` on the page.
- After a change the script dispatches a `themechange` event on `window`; `Chart.astro` redraws on it (in addition to its existing system-colour-scheme listener).
- The phone dropdown becomes a panel (`.menu-panel`) holding the link list and the control.

## Left to the builder
Exact sizes/spacing (touch target at least 32px high), hover/active tints, wording of the three labels (default: Auto, Light, Dark).

## Definition of done
`npm test` and `npm run build` pass; tests for `parseTheme`, `applyTheme`, `loadTheme`/`saveTheme` (including throwing storage) and the init snippet; in a real browser: choose Dark under an OS-light browser and Light under an OS-dark browser, reload and see the choice kept with no flash, charts recolour without reload, Auto restores system behaviour, phone menu shows the control, no overflow at 390px, keyboard focus ring visible; AGENTS.md updated; nothing committed.

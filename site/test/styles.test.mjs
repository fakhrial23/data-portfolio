import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const css = fs.readFileSync(new URL('../src/styles/site.css', import.meta.url), 'utf8');

/** Declarations of the first rule whose selector list contains `selector`. */
function rule(selector) {
  const re = new RegExp(`(?:^|\\})\\s*([^{}]*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^{}]*)\\{([^}]*)\\}`, 'm');
  const m = re.exec(css);
  assert.ok(m, `no rule found for ${selector}`);
  return m[2];
}

test('chart tooltips follow the card colour, so they are readable in dark mode', () => {
  // Observable Plot paints tooltips with --plot-background (white by default).
  assert.match(rule('.chart svg'), /--plot-background:\s*var\(--surface\)/);
});

test('project rows keep a visible keyboard focus ring inside the clipped card', () => {
  // .rows has overflow: hidden, so an outside outline would be cut off: the ring must be inset.
  assert.match(rule('.row:focus-visible'), /outline-offset:\s*-\d+px/);
});

test('project cards keep a visible focus ring and are not clipped', () => {
  assert.match(rule('.project-card:focus-visible'), /outline-offset:\s*\d/);
  const card = css.match(/\.project-card\s*\{([^}]*)\}/);
  assert.ok(card, 'a .project-card rule exists');
  assert.doesNotMatch(card[1], /overflow:\s*hidden/, 'overflow: hidden would cut the focus ring');
});

test('card category label can wrap a long one-word name (no sideways page scroll on phones)', () => {
  assert.match(rule('.pc-meta'), /overflow-wrap:\s*anywhere/);
});

test('theme control: the hidden attribute still hides it (display must not override it)', () => {
  assert.match(rule('.theme[hidden]'), /display:\s*none/);
});

test('theme control: buttons keep a visible inset focus ring', () => {
  assert.match(rule('.theme button:focus-visible'), /outline-offset:\s*-\d+px/);
});

test('intro: two columns (text + glance panel) only when the content area is wide enough', () => {
  // The viewport also holds a 232px sidebar and 80px of padding, so 860px is far too early.
  const m = css.match(/@media \(min-width: (\d+)px\)\s*\{\s*\.intro-with-glance\s*\{[^}]*grid-template-columns:[^}]*auto/);
  assert.ok(m, 'a media rule switches .intro-with-glance to two columns');
  assert.ok(Number(m[1]) >= 1100, `two-column breakpoint is ${m[1]}px, expected at least 1100px`);
});

test('intro: the glance boxes share the row when stacked under the text', () => {
  assert.match(rule('.glance > div'), /flex:\s*1 1/);
});

test('key numbers: on a phone the KPI cards sit two per row, not one tall stack', () => {
  const css = fs.readFileSync(new URL('../src/styles/site.css', import.meta.url), 'utf8');
  const phone = css.match(/@media \(max-width: 720px\)\s*\{[^@]*?\.kpis\s*\{[^}]*\}/);
  assert.ok(phone, 'a phone media query styles .kpis');
  assert.match(phone[0], /repeat\(2, minmax\(0, 1fr\)\)/);
});

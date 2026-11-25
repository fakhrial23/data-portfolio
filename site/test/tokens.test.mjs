import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { contrast } from '../src/lib/contrast.mjs';

const css = fs.readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

/** Collect `--name: value;` declarations from one CSS block body. */
function declarations(body) {
  const map = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) map[m[1]] = m[2].trim();
  return map;
}

/** Body of the first `{ ... }` block that follows `selector` (blocks here are not nested). */
function blockAfter(selector) {
  const at = css.indexOf(selector);
  assert.notEqual(at, -1, `selector not found in tokens.css: ${selector}`);
  const open = css.indexOf('{', at);
  const close = css.indexOf('}', open);
  return declarations(css.slice(open + 1, close));
}

const light = blockAfter(':root {');
const dark = blockAfter(":root:where(:not([data-theme='light']))");
const darkAttr = blockAfter(":root[data-theme='dark']");
const modes = { light, dark, darkAttr };
const series = Array.from({ length: 8 }, (_, i) => `--series-${i + 1}`);

test('contrast: matches known WCAG ratios', () => {
  assert.ok(Math.abs(contrast('#000000', '#ffffff') - 21) < 0.01);
  assert.ok(Math.abs(contrast('#ffffff', '#000000') - 21) < 0.01);
  assert.ok(Math.abs(contrast('#777777', '#ffffff') - 4.48) < 0.05);
});

for (const [mode, t] of Object.entries(modes)) {
  test(`tokens (${mode}): text and accent text are readable on page and card`, () => {
    assert.ok(contrast(t['--ink'], t['--paper']) >= 7, 'ink on paper');
    for (const bg of ['--paper', '--surface']) {
      assert.ok(contrast(t['--ink-2'], t[bg]) >= 4.5, `ink-2 on ${bg}`);
      assert.ok(contrast(t['--accent-text'], t[bg]) >= 4.5, `accent-text on ${bg}`);
    }
    assert.ok(contrast(t['--hanko'], t['--surface']) >= 4.5, 'hanko on surface');
    assert.ok(contrast(t['--on-accent'], t['--accent']) >= 4.5, 'text on a filled accent button');
  });

  test(`tokens (${mode}): all 8 series colours exist, are distinct, and are visible on the card`, () => {
    const colours = series.map((name) => t[name]);
    assert.ok(colours.every(Boolean), 'every --series-N is defined');
    assert.equal(new Set(colours).size, 8, 'series colours are distinct');
    // The dataviz validator allows light slots 3-5 below 3:1 ("relief rule") because every chart
    // has a data table; no other slot may fall below 3:1, and the relief slots stay above 2:1.
    const relief = mode === 'light' ? ['--series-3', '--series-4', '--series-5'] : [];
    for (const name of series) {
      const min = relief.includes(name) ? 2 : 3;
      assert.ok(contrast(t[name], t['--surface']) >= min, `${name} on surface (min ${min})`);
    }
  });
}

test('tokens: the two dark blocks never drift apart', () => {
  assert.deepEqual(dark, darkAttr);
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { canShowEndLabels, endLabelMargin, wrapLabel } from '../src/lib/chartlabels.mjs';

test('wrapLabel: a label that fits stays on one line', () => {
  assert.deepEqual(wrapLabel('13+ months', 10), { text: '13+ months', lines: 1, fits: true });
  assert.deepEqual(wrapLabel('A', 3), { text: 'A', lines: 1, fits: true });
});

test('wrapLabel: a long label breaks at spaces instead of being rotated', () => {
  assert.deepEqual(wrapLabel('0-3 months', 6), { text: '0-3\nmonths', lines: 2, fits: true });
  assert.deepEqual(wrapLabel('Never paid', 6), { text: 'Never\npaid', lines: 2, fits: true });
  assert.deepEqual(wrapLabel('home improvement loans', 12), {
    text: 'home\nimprovement\nloans',
    lines: 3,
    fits: true,
  });
});

test('wrapLabel: a single word longer than the width cannot be split, so it does not fit', () => {
  const r = wrapLabel('Extraordinarily', 6);
  assert.equal(r.text, 'Extraordinarily');
  assert.equal(r.fits, false);
});

test('wrapLabel: numbers and dates are labels too', () => {
  assert.equal(wrapLabel(2011, 4).text, '2011');
  assert.equal(wrapLabel('', 4).text, '');
});

test('endLabelMargin: room for the longest series name plus a gap', () => {
  assert.equal(endLabelMargin(['Promised', 'Net cash return']), 15 * 7 + 16);
  assert.equal(endLabelMargin([]), 0);
});

test('canShowEndLabels: only when the labels leave most of the width for the plot', () => {
  const names = ['Promised', 'Net cash return'];
  assert.equal(canShowEndLabels(names, 316), false); // a phone: use the legend only
  assert.equal(canShowEndLabels(names, 620), true); // a desktop card
  assert.equal(canShowEndLabels(['A', 'B'], 316), true); // short names fit on a phone
  assert.equal(canShowEndLabels([], 620), false);
});

test('chart: uses the helpers instead of always rotating bar labels', () => {
  const chart = fs.readFileSync(new URL('../src/components/Chart.astro', import.meta.url), 'utf8');
  assert.match(chart, /wrapLabel\(/);
  assert.match(chart, /canShowEndLabels\(/);
  assert.match(chart, /endLabelMargin\(/);
});

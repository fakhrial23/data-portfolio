import assert from 'node:assert/strict';
import test from 'node:test';
import { addHeadingIds, aggregate, formatValue, slugify } from '../src/lib/format.mjs';

const rows = [{ v: 100 }, { v: 150 }, { v: 120 }, { v: 'x' }, { v: null }];

test('aggregate: each aggregation, ignoring non-numeric values', () => {
  assert.equal(aggregate(rows, 'v', 'first'), 100);
  assert.equal(aggregate(rows, 'v', 'last'), 120);
  assert.equal(aggregate(rows, 'v', 'sum'), 370);
  assert.equal(aggregate(rows, 'v', 'max'), 150);
  assert.equal(aggregate(rows, 'v', 'min'), 100);
  assert.ok(Math.abs(aggregate(rows, 'v', 'mean') - 370 / 3) < 1e-9);
  assert.ok(Math.abs(aggregate(rows, 'v', 'change_pct') - 0.2) < 1e-9);
});

test('aggregate: no numeric values or zero baseline gives null; unknown agg throws', () => {
  assert.equal(aggregate([], 'v', 'sum'), null);
  assert.equal(aggregate([{ v: 'a' }], 'v', 'last'), null);
  assert.equal(aggregate([{ v: 0 }, { v: 5 }], 'v', 'change_pct'), null);
  assert.throws(() => aggregate(rows, 'v', 'median'), /Unknown aggregation/);
});

test('formatValue: number, percent, compact, currency, missing', () => {
  assert.equal(formatValue(1234.5, 'number'), '1,235');
  assert.equal(formatValue(12.345, 'number'), '12.3');
  assert.equal(formatValue(0.0345, 'percent'), '3.5%');
  assert.equal(formatValue(0.5, 'percent', { decimals: 0 }), '50%');
  assert.equal(formatValue(12900, 'compact'), '12.9K');
  assert.equal(formatValue(1234, 'currency', { currency: 'BRL' }), 'R$1,234');
  assert.equal(formatValue(2500000, 'currency', { currency: 'BRL' }), 'R$2.5M');
  assert.equal(formatValue(null), '–');
  assert.equal(formatValue(Number.NaN, 'percent'), '–');
});

test('slugify and heading ids: unique, stable, and listed for the table of contents', () => {
  assert.equal(slugify('The <em>question</em> &amp; data'), 'the-question-data');
  const { html, toc } = addHeadingIds('<h2>Findings</h2><p>x</p><h2>Findings</h2><h2>Limits</h2>');
  assert.deepEqual(toc.map((t) => t.id), ['findings', 'findings-2', 'limits']);
  assert.match(html, /<h2 id="findings">Findings<\/h2>/);
  assert.match(html, /<h2 id="findings-2">Findings<\/h2>/);
});

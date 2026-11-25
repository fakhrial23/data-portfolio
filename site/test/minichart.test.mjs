import assert from 'node:assert/strict';
import test from 'node:test';
import { miniChart } from '../src/lib/minichart.mjs';

const pairs = (points) => points.split(' ').map((p) => p.split(',').map(Number));
const line = (values, extra = {}) => ({ type: 'line', y: 'y', rows: values.map((y) => ({ y })), ...extra });
const bar = (values, extra = {}) => ({ type: 'bar', y: 'y', rows: values.map((y) => ({ y })), ...extra });

/** Every shape must be free of NaN / Infinity, whatever the input was. */
function clean(shape) {
  assert.doesNotMatch(JSON.stringify(shape), /NaN|Infinity|null/);
  return shape;
}

test('line: rising values give a polyline that climbs on screen and stays inside the box', () => {
  const s = clean(miniChart(line([1, 2, 3, 4, 5])));
  assert.equal(s.kind, 'line');
  const pts = pairs(s.points);
  assert.equal(pts.length, 5);
  assert.ok(pts[0][1] > pts.at(-1)[1], 'first point is lower on screen (larger y) than the last');
  assert.equal(pts[0][0], 3, 'a margin on the left');
  assert.equal(pts.at(-1)[0], s.width - 3, 'a margin on the right so the end dot is not clipped');
  for (const [x, y] of pts) {
    assert.ok(x >= 3 && x <= s.width - 3 && y >= 3 && y <= s.height - 3);
  }
});

test('line: all-equal values draw a flat line in the vertical middle', () => {
  const s = clean(miniChart(line([7, 7, 7])));
  assert.equal(s.kind, 'line');
  assert.ok(pairs(s.points).every(([, y]) => y === s.height / 2));
});

test('line: a single usable value or no rows gives kind none', () => {
  assert.deepEqual(miniChart(line([5])), { kind: 'none' });
  assert.deepEqual(miniChart(line([])), { kind: 'none' });
});

test('values: null, empty string and text are skipped; numeric strings are used', () => {
  const s = clean(miniChart(line([1, null, '', 'abc', '3', 5, true, undefined])));
  assert.equal(s.kind, 'line');
  assert.equal(pairs(s.points).length, 3);
});

test('series: only the first series in file order is drawn', () => {
  const rows = [];
  for (let i = 1; i <= 4; i++) {
    rows.push({ s: 'New', y: i });
    rows.push({ s: 'Returning', y: 100 + i });
  }
  const s = clean(miniChart({ type: 'line', y: 'y', series: 's', rows }));
  const pts = pairs(s.points);
  assert.equal(pts.length, 4, 'only the New rows');
  // New spans 1..4 only: the line must use the full height, which it would not if 101..104 were mixed in.
  const ys = pts.map(([, y]) => y);
  assert.ok(Math.max(...ys) - Math.min(...ys) > s.height * 0.6);
});

test('series: rows missing the value are skipped', () => {
  const rows = [{ s: 'A', y: 1 }, { s: 'A' }, { s: 'A', y: 2 }, { s: 'B', y: 9 }];
  const s = clean(miniChart({ type: 'line', y: 'y', series: 's', rows }));
  assert.equal(pairs(s.points).length, 2);
});

test('thinning: more than maxPoints values are thinned evenly, keeping first and last', () => {
  const values = Array.from({ length: 100 }, (_, i) => i);
  const s = clean(miniChart(line(values), { maxPoints: 24 }));
  const pts = pairs(s.points);
  assert.equal(pts.length, 24);
  assert.equal(pts[0][0], 3);
  assert.equal(pts.at(-1)[0], s.width - 3);
  // evenly thinned from a rising series: the polyline is still monotonic
  assert.ok(pts.every((p, i) => i === 0 || p[1] <= pts[i - 1][1]));
});

test('bar: heights are proportional to the value and anchored to the baseline', () => {
  const s = clean(miniChart(bar([10, 5, 0])));
  assert.equal(s.kind, 'bar');
  assert.equal(s.bars.length, 3);
  const [a, b, c] = s.bars;
  assert.ok(Math.abs(b.height - a.height / 2) < 0.2);
  assert.equal(c.height, 0);
  for (const r of s.bars) assert.ok(Math.abs(r.y + r.height - s.height) < 0.01);
});

test('bar: more than maxBars values are capped', () => {
  const s = clean(miniChart(bar(Array.from({ length: 30 }, (_, i) => i + 1)), { maxBars: 12 }));
  assert.equal(s.bars.length, 12);
});

test('bar: horizontal bar charts use the same vertical bars', () => {
  const s = clean(miniChart(bar([3, 2, 1], { horizontal: true })));
  assert.equal(s.kind, 'bar');
});

test('bar: a negative value gives kind none; zero usable values give kind none', () => {
  assert.deepEqual(miniChart(bar([4, -1, 2])), { kind: 'none' });
  assert.deepEqual(miniChart(bar([null, 'x'])), { kind: 'none' });
  assert.deepEqual(miniChart(bar([0, 0])), { kind: 'none' });
});

test('bar: a single bar is allowed', () => {
  const s = clean(miniChart(bar([8])));
  assert.equal(s.kind, 'bar');
  assert.equal(s.bars.length, 1);
});

test('a chart with no rows or no y column never throws', () => {
  assert.deepEqual(miniChart({ type: 'line', y: 'y', rows: [] }), { kind: 'none' });
  assert.deepEqual(miniChart({ type: 'bar', y: 'missing', rows: [{ a: 1 }] }), { kind: 'none' });
});

test('line: floating-point noise is flat, not a full-height spike', () => {
  const s = clean(miniChart(line([0.1, 0.10000000000000002, 0.1])));
  assert.equal(s.kind, 'line');
  assert.ok(pairs(s.points).every(([, y]) => y === s.height / 2));
});

test('line: a real but small change is still drawn as a change', () => {
  const s = clean(miniChart(line([100, 101, 102])));
  const ys = pairs(s.points).map(([, y]) => y);
  assert.ok(ys[0] > ys[2]);
});

test('series: a null series value on the first row does not hide the real series', () => {
  const rows = [{ s: null, y: 5 }, { s: 'A', y: 1 }, { s: 'A', y: 2 }, { s: 'A', y: 3 }];
  const s = clean(miniChart({ type: 'line', y: 'y', series: 's', rows }));
  assert.equal(s.kind, 'line');
  assert.equal(pairs(s.points).length, 3);
});

test('line: rows exported newest-first are drawn oldest-first, like the full chart', () => {
  const rows = [
    { month: '2025-03-01', y: 30 },
    { month: '2025-02-01', y: 20 },
    { month: '2025-01-01', y: 10 },
  ];
  const s = clean(miniChart({ type: 'line', x: 'month', y: 'y', rows }));
  const pts = pairs(s.points);
  assert.ok(pts[0][1] > pts.at(-1)[1], 'the line still climbs from left to right');
});

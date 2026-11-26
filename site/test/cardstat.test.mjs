import assert from 'node:assert/strict';
import test from 'node:test';
import { cardStat, pickCardChart } from '../src/lib/cardstat.mjs';

const months = ['2025-01-01', '2025-02-01', '2025-03-01', '2025-04-01', '2025-05-01', '2025-06-01'];
const line = (rows, extra = {}) => ({ type: 'line', x: 'month', y: 'orders', rows, ...extra });
const series = (values, dates = months) => dates.map((month, i) => ({ month, orders: values[i] }));

test('line: change from first to last point, with the period named from the x labels', () => {
  const s = cardStat(line(series([120, 135, 150, 148, 170, 192])));
  assert.deepEqual(s, { value: '+60.0%', note: 'Jan 2025 → Jun 2025' });
});

test('line: a fall shows a minus sign and a flat line shows 0.0%', () => {
  assert.equal(cardStat(line(series([100, 88], months.slice(0, 2)))).value, '-12.0%');
  assert.equal(cardStat(line(series([50, 50], months.slice(0, 2)))).value, '0.0%');
});

test('line: non-date x labels are used as they are', () => {
  const s = cardStat(line([{ month: 'Q1', orders: 10 }, { month: 'Q4', orders: 15 }]));
  assert.deepEqual(s, { value: '+50.0%', note: 'Q1 → Q4' });
});

test('line: a zero start, a single point, or no usable values gives no stat', () => {
  assert.equal(cardStat(line(series([0, 10], months.slice(0, 2)))), null);
  assert.equal(cardStat(line(series([10], months.slice(0, 1)))), null);
  assert.equal(cardStat(line([])), null);
  assert.equal(cardStat(line([{ month: 'a', orders: 'x' }, { month: 'b', orders: null }])), null);
});

test('line: null and text values are skipped, numeric strings are used', () => {
  const s = cardStat(
    line([
      { month: 'a', orders: null },
      { month: 'b', orders: '100' },
      { month: 'c', orders: 'abc' },
      { month: 'd', orders: 150 },
    ]),
  );
  assert.deepEqual(s, { value: '+50.0%', note: 'b → d' });
});

test('line: with a series column only the first named series counts', () => {
  const rows = [
    { month: '2025-01-01', segment: null, orders: 1 },
    { month: '2025-01-01', segment: 'New', orders: 100 },
    { month: '2025-06-01', segment: 'New', orders: 150 },
    { month: '2025-01-01', segment: 'Returning', orders: 20 },
    { month: '2025-06-01', segment: 'Returning', orders: 60 },
  ];
  const s = cardStat(line(rows, { series: 'segment' }));
  // The note names the series, so a multi-series chart's number is never taken for the whole chart.
  assert.deepEqual(s, { value: '+50.0%', note: 'New: Jan 2025 → Jun 2025' });
});

const bars = (rows, extra = {}) => ({ type: 'bar', x: 'method', y: 'orders', rows, ...extra });
const methods = [
  { method: 'credit_card', orders: 520 },
  { method: 'boleto', orders: 210 },
  { method: 'voucher', orders: 60 },
];

test('bar: the leading category and its value', () => {
  assert.deepEqual(cardStat(bars(methods)), { value: '520', note: 'credit_card leads' });
});

test('bar: the leader is the largest value wherever it sits, and y_format is honoured', () => {
  const rows = [
    { method: 'a', share: 0.2 },
    { method: 'b', share: 0.34 },
  ];
  assert.deepEqual(cardStat(bars(rows, { y: 'share', y_format: 'percent' })), { value: '34.0%', note: 'b leads' });
});

test('bar: a negative value, a single bar, all zeros or no rows gives no stat', () => {
  assert.equal(cardStat(bars([{ method: 'a', orders: 5 }, { method: 'b', orders: -1 }])), null);
  assert.equal(cardStat(bars([{ method: 'a', orders: 5 }])), null);
  assert.equal(cardStat(bars([{ method: 'a', orders: 0 }, { method: 'b', orders: 0 }])), null);
  assert.equal(cardStat(bars([])), null);
});

test('no stat ever contains NaN, undefined or Infinity', () => {
  const charts = [line(series([1, 1e308], months.slice(0, 2))), bars(methods), line(series([3, 9], months.slice(0, 2)))];
  for (const chart of charts) {
    const s = cardStat(chart);
    if (s) assert.doesNotMatch(JSON.stringify(s), /NaN|undefined|Infinity/);
  }
});

test('line: a zero or negative start gives no stat (a ratio over a negative base flips the sign)', () => {
  assert.equal(cardStat(line(series([-10, 10], months.slice(0, 2)))), null);
  assert.equal(cardStat(line(series([-5, -10], months.slice(0, 2)))), null);
});

test('line: a rate (y_format percent) shows the change in percentage points, not a relative change', () => {
  const rate = (a, b) => cardStat(line(series([a, b], months), { y_format: 'percent' }));
  assert.deepEqual(rate(0.02, 0.03), { value: '+1.0 pp', note: 'Jan 2025 → Feb 2025' });
  assert.equal(rate(0.05, 0.03).value, '-2.0 pp');
  assert.equal(rate(0.04, 0.04).value, '0.0 pp');
  assert.equal(rate(0, 0.01).value, '+1.0 pp', 'a zero start is fine for point changes');
  assert.equal(rate(-0.01, 0.01).value, '+2.0 pp');
});

test('line: absurd relative changes (more than 1000%) give no stat', () => {
  assert.equal(cardStat(line(series([0.0001, 1000], months.slice(0, 2)))), null);
  assert.equal(cardStat(line(series([1, 12], months.slice(0, 2)))), null);
  assert.equal(cardStat(line(series([1, 11], months.slice(0, 2)))).value, '+1,000.0%');
});

test('line: dates within one month are shown in full', () => {
  const s = cardStat(line([{ month: '2025-01-05', orders: 10 }, { month: '2025-01-28', orders: 15 }]));
  assert.deepEqual(s, { value: '+50.0%', note: 'Jan 5, 2025 → Jan 28, 2025' });
});

test('line: rows exported newest-first are read oldest-first, like the full chart', () => {
  const rows = [
    { month: '2025-06-01', orders: 192 },
    { month: '2025-03-01', orders: 150 },
    { month: '2025-01-01', orders: 120 },
  ];
  assert.deepEqual(cardStat(line(rows)), { value: '+60.0%', note: 'Jan 2025 → Jun 2025' });
});

test('line: non-date x labels are never re-ordered', () => {
  const s = cardStat(line([{ month: 'Q4', orders: 10 }, { month: 'Q1', orders: 20 }]));
  assert.deepEqual(s, { value: '+100.0%', note: 'Q4 → Q1' });
});

test('bar: with a series column the note names the series the leader belongs to', () => {
  const rows = [
    { method: 'a', segment: 'New', orders: 5 },
    { method: 'b', segment: 'New', orders: 9 },
    { method: 'a', segment: 'Returning', orders: 50 },
    { method: 'b', segment: 'Returning', orders: 40 },
  ];
  assert.deepEqual(cardStat(bars(rows, { series: 'segment' })), { value: '9', note: 'New: b leads' });
});

test('bar: more bars than the preview can draw gives no stat (the number must match the picture)', () => {
  const many = (n) => Array.from({ length: n }, (_, i) => ({ method: `m${i}`, orders: i + 1 }));
  assert.ok(cardStat(bars(many(12))));
  assert.equal(cardStat(bars(many(13))), null);
});

test('a currency format without a valid currency code never throws and gives no stat', () => {
  const rows = [{ method: 'a', orders: 5000 }, { method: 'b', orders: 100 }];
  assert.doesNotThrow(() => cardStat(bars(rows, { y_format: 'currency', currency: 'Rp' })));
  assert.equal(cardStat(bars(rows, { y_format: 'currency', currency: 'Rp' })), null);
  assert.equal(cardStat(bars(rows, { y_format: 'currency' })), null);
  assert.ok(cardStat(bars(rows, { y_format: 'currency', currency: 'IDR' })));
});

test('pickCardChart: the chart marked card wins, otherwise the first chart', () => {
  const a = { id: 'a', type: 'line' };
  const b = { id: 'b', type: 'bar', card: true };
  assert.equal(pickCardChart([a, b]), b);
  assert.equal(pickCardChart([a, { id: 'c', type: 'bar' }]), a);
  assert.equal(pickCardChart([]), undefined);
  assert.equal(pickCardChart(undefined), undefined);
});

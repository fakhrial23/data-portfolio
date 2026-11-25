// Geometry for the tiny preview chart on a project card. Pure: rows in, SVG numbers out.
// Never invents data: values that are not numbers are skipped, and a shape that would mislead
// (a line from one point, bars with negative values) is reported as { kind: 'none' }.

const PAD = 3; // keeps the line and its end dot inside the box
const GAP = 2; // space between bars
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;
/** How many bars the preview draws; cardstat.mjs shows no number for a bar chart with more. */
export const MAX_BARS = 12;

const round = (n) => Math.round(n * 10) / 10;

function usable(value) {
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));
}

/** Evenly pick `max` items from `items`, always keeping the first and the last. */
function thin(items, max) {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, i) => items[Math.round((i * (items.length - 1)) / (max - 1))]);
}

/**
 * The series a card preview (and its number) describe: the first one that has a name (a NULL group
 * that sorts first must not hide the real one). Null when the chart has no series column.
 */
export function firstSeriesName(chart) {
  if (!chart.series) return null;
  const named = (chart.rows ?? []).find((row) => row[chart.series] !== null && row[chart.series] !== undefined);
  return named ? named[chart.series] : null;
}

/**
 * The rows a card preview (and its number) are based on: the first named series only, and only rows
 * whose y is a real number. Shared with cardstat.mjs so the picture and the number never disagree.
 * @param {{x?: string, y: string, series?: string | null, rows: object[]}} chart
 * @returns {{x: unknown, y: number}[]}
 */
export function usableRows(chart) {
  let rows = chart.rows ?? [];
  const name = firstSeriesName(chart);
  if (name !== null) rows = rows.filter((row) => row[chart.series] === name);
  const out = rows.filter((row) => usable(row[chart.y])).map((row) => ({ x: row[chart.x], y: Number(row[chart.y]) }));
  // The full chart plots a date axis in date order whatever the row order, so a line preview must too.
  if (chart.type === 'line' && out.length > 1 && out.every((r) => ISO_DATE.test(String(r.x)) && Number.isFinite(Date.parse(String(r.x))))) {
    return [...out].sort((a, b) => Date.parse(String(a.x)) - Date.parse(String(b.x)));
  }
  return out;
}

/**
 * @param {{type: string, y: string, series?: string | null, rows: object[]}} chart
 * @param {{width?: number, height?: number, maxPoints?: number, maxBars?: number}} [opts]
 * @returns {{kind: 'line', width: number, height: number, points: string}
 *   | {kind: 'bar', width: number, height: number, bars: {x: number, y: number, width: number, height: number}[]}
 *   | {kind: 'none'}}
 */
export function miniChart(chart, { width = 200, height = 40, maxPoints = 24, maxBars = MAX_BARS } = {}) {
  const values = usableRows(chart).map((row) => row.y);

  if (chart.type === 'line') {
    if (values.length < 2) return { kind: 'none' };
    const picked = thin(values, maxPoints);
    const lo = Math.min(...picked);
    const hi = Math.max(...picked);
    const span = hi - lo;
    // Float noise (0.1 vs 0.10000000000000002) is not a trend: treat it as flat.
    const flat = span <= 1e-9 * Math.max(Math.abs(hi), Math.abs(lo), 1);
    const points = picked
      .map((v, i) => {
        // Margin on both sides so the end dot is not clipped by the SVG edge.
        const x = PAD + (i * (width - 2 * PAD)) / (picked.length - 1);
        const y = flat ? height / 2 : PAD + (1 - (v - lo) / span) * (height - 2 * PAD);
        return `${round(x)},${round(y)}`;
      })
      .join(' ');
    return { kind: 'line', width, height, points };
  }

  // Bars (also used for horizontal bar charts and any other type).
  if (values.length === 0 || values.some((v) => v < 0)) return { kind: 'none' };
  const picked = thin(values, maxBars);
  const top = Math.max(...picked);
  if (top === 0) return { kind: 'none' };
  const slot = width / picked.length;
  const barWidth = Math.max(1, slot - GAP);
  const bars = picked.map((v, i) => {
    const h = (v / top) * (height - 2);
    return { x: round(i * slot + GAP / 2), y: round(height - h), width: round(barWidth), height: round(h) };
  });
  return { kind: 'bar', width, height, bars };
}

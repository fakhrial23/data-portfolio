// The one number shown on a project card, computed from the same rows as the mini chart.
// Pure. Never invents or exaggerates a figure: when it cannot be stated honestly it returns null.
import { formatValue } from './format.mjs';
import { MAX_BARS, firstSeriesName, usableRows } from './minichart.mjs';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;
/** A relative change above 1000% reads as noise, not information. */
const MAX_RELATIVE_CHANGE = 10;

function parseDate(value) {
  const text = String(value ?? '').trim();
  if (!ISO_DATE.test(text)) return null;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** ISO dates read as "Jan 2025" (or "Jan 5, 2025" when `full`); anything else is shown as it is. */
function labelX(value, full = false) {
  if (value === null || value === undefined) return '';
  const date = parseDate(value);
  if (!date) return String(value).trim();
  return date.toLocaleDateString(
    'en-US',
    full ? { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' } : { month: 'short', year: 'numeric', timeZone: 'UTC' },
  );
}

const sameMonth = (a, b) => {
  const [da, db] = [parseDate(a), parseDate(b)];
  return Boolean(da && db && da.getUTCFullYear() === db.getUTCFullYear() && da.getUTCMonth() === db.getUTCMonth());
};

/**
 * @param {{type: string, x?: string, y: string, series?: string | null, y_format?: string, currency?: string, rows: object[]}} chart
 * @returns {{value: string, note: string} | null}
 *   line: change from the first to the last value with the period as the note; a rate (y_format
 *     percent) shows the change in percentage points ("+1.0 pp") instead of a relative change.
 *   bar: the largest value with "<category> leads" as the note.
 *   With a series column the note starts with the series name ("New: ..."), because the number
 *   describes that one series, not the whole chart.
 */
export function cardStat(chart) {
  const rows = usableRows(chart);
  const name = firstSeriesName(chart);
  const prefix = name !== null ? `${name}: ` : '';

  if (chart.type === 'line') {
    if (rows.length < 2) return null;
    const first = rows[0];
    const last = rows[rows.length - 1];
    const full = sameMonth(first.x, last.x);
    const from = labelX(first.x, full);
    const to = labelX(last.x, full);
    const note = from && to ? `${prefix}${from} → ${to}` : '';

    if (chart.y_format === 'percent') {
      const points = Math.round((last.y - first.y) * 1000) / 10;
      if (!Number.isFinite(points)) return null;
      return { value: `${points > 0 ? '+' : ''}${points.toFixed(1)} pp`, note };
    }

    // A ratio over a zero or negative start is meaningless (a negative base flips the sign).
    if (first.y <= 0) return null;
    const change = last.y / first.y - 1;
    if (!Number.isFinite(change) || Math.abs(change) > MAX_RELATIVE_CHANGE) return null;
    return { value: `${change > 0 ? '+' : ''}${formatValue(change, 'percent')}`, note };
  }

  // Bars (also horizontal bar charts and any other type). More bars than the preview draws would
  // make the number disagree with the picture, so no number then.
  if (rows.length < 2 || rows.length > MAX_BARS || rows.some((row) => row.y < 0)) return null;
  const leader = rows.reduce((best, row) => (row.y > best.y ? row : best), rows[0]);
  if (leader.y === 0) return null;
  let value;
  try {
    value = formatValue(leader.y, chart.y_format ?? 'compact', { currency: chart.currency });
  } catch {
    return null; // e.g. an invalid currency code: shared/projects.py reports it; the card just omits the number
  }
  const label = labelX(leader.x);
  return { value, note: label ? `${prefix}${label} leads` : '' };
}

/**
 * The chart a project card previews: the one marked `card: true` in project.yaml, otherwise the
 * first chart. Lets a project show its clearest chart on the card without reordering the page.
 */
export function pickCardChart(charts) {
  if (!charts || charts.length === 0) return undefined;
  return charts.find((chart) => chart.card === true) ?? charts[0];
}

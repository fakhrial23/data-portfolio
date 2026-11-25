// Pure formatting + aggregation helpers, shared by build-time code (KPIs) and the browser (charts).
// Keep this file free of Node-only imports.

const LOCALE = 'en-US';

/**
 * @param {number} value
 * @param {'number'|'percent'|'compact'|'currency'} format
 * @param {{currency?: string, decimals?: number}} [opts]
 *   percent expects a ratio (0.034 -> "3.4%").
 */
export function formatValue(value, format = 'number', { currency, decimals } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  const abs = Math.abs(value);
  switch (format) {
    case 'percent':
      return new Intl.NumberFormat(LOCALE, {
        style: 'percent',
        minimumFractionDigits: decimals ?? 1,
        maximumFractionDigits: decimals ?? 1,
      }).format(value);
    case 'compact':
      return new Intl.NumberFormat(LOCALE, {
        notation: 'compact',
        maximumFractionDigits: decimals ?? 1,
      }).format(value);
    case 'currency':
      return new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency,
        notation: abs >= 100000 ? 'compact' : 'standard',
        maximumFractionDigits: decimals ?? (abs >= 100000 ? 1 : 0),
      }).format(value);
    default:
      return new Intl.NumberFormat(LOCALE, {
        maximumFractionDigits: decimals ?? (abs >= 100 ? 0 : 1),
      }).format(value);
  }
}

/** Reduce one numeric column of JSON rows to a single value. Returns null when undefined. */
export function aggregate(rows, column, agg) {
  const values = rows.map((r) => r[column]).filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (values.length === 0) return null;
  switch (agg) {
    case 'first':
      return values[0];
    case 'last':
      return values[values.length - 1];
    case 'sum':
      return values.reduce((a, b) => a + b, 0);
    case 'max':
      return Math.max(...values);
    case 'min':
      return Math.min(...values);
    case 'mean':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'change_pct': {
      const first = values[0];
      return first === 0 ? null : values[values.length - 1] / first - 1;
    }
    default:
      throw new Error(`Unknown aggregation '${agg}'`);
  }
}

export function slugify(text) {
  return String(text)
    .replace(/<[^>]*>/g, '')
    .toLowerCase()
    .replace(/&[a-z]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Add ids to <h2> headings and return {html, toc:[{id,text}]} for the page's table of contents. */
export function addHeadingIds(html) {
  const toc = [];
  const used = new Set();
  const out = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner) => {
    const text = inner.replace(/<[^>]*>/g, '');
    let id = slugify(inner) || 'section';
    for (let n = 2; used.has(id); n++) id = `${slugify(inner) || 'section'}-${n}`;
    used.add(id);
    toc.push({ id, text });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html: out, toc };
}

// Pure helpers for axis and end labels on small screens. Rough character widths (a 12px sans
// face is about 7px per character) are enough: the aim is to avoid clipped or diagonal text.

const CHAR_PX = 7;
const END_LABEL_GAP = 16; // the 10px offset from the last point plus some slack
/** End labels are drawn only when they take at most this share of the chart width. */
const END_LABEL_MAX_SHARE = 0.32;

/**
 * Break a label at spaces so no line is longer than `maxChars`. A single word that is longer
 * cannot be split, so `fits` is then false (the caller can rotate the labels instead).
 * @returns {{text: string, lines: number, fits: boolean}}
 */
export function wrapLabel(label, maxChars) {
  const words = String(label ?? '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return { text: '', lines: 1, fits: true };
  const lines = [];
  let line = words[0];
  for (const word of words.slice(1)) {
    if (`${line} ${word}`.length <= maxChars) line = `${line} ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  lines.push(line);
  return { text: lines.join('\n'), lines: lines.length, fits: lines.every((l) => l.length <= maxChars) };
}

/** Pixels to keep free on the right for the longest series name drawn at the end of its line. */
export function endLabelMargin(names) {
  if (!names || names.length === 0) return 0;
  return Math.max(...names.map((n) => String(n).length)) * CHAR_PX + END_LABEL_GAP;
}

/** Direct end labels only when they leave most of the width for the plot; else the legend alone. */
export function canShowEndLabels(names, width) {
  if (!names || names.length === 0) return false;
  return endLabelMargin(names) <= width * END_LABEL_MAX_SHARE;
}

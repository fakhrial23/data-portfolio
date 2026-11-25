// Light/dark choice. Pure helpers (they take the root element and storage as arguments, so they
// can be tested without a browser). The choice is 'light', 'dark' or 'auto' (follow the system).
// 'auto' is stored as "no key" and shown as "no data-theme attribute"; the CSS in tokens.css
// handles both attribute values and the system preference.

export const THEME_KEY = 'theme';

/** Anything that is not exactly 'light' or 'dark' means auto. */
export function parseTheme(raw) {
  return raw === 'light' || raw === 'dark' ? raw : 'auto';
}

/** Put the choice on the root element (data-theme), or remove it for auto. Returns the clean choice. */
export function applyTheme(root, theme) {
  const clean = parseTheme(theme);
  if (clean === 'auto') delete root.dataset.theme;
  else root.dataset.theme = clean;
  return clean;
}

/** Read the saved choice. Blocked, missing or absent storage means auto (never throws). */
export function loadTheme(storage) {
  try {
    return parseTheme(storage.getItem(THEME_KEY));
  } catch {
    return 'auto';
  }
}

/** Save the choice (auto removes the key). Returns false instead of throwing when storage is blocked. */
export function saveTheme(storage, theme) {
  try {
    const clean = parseTheme(theme);
    if (clean === 'auto') storage.removeItem(THEME_KEY);
    else storage.setItem(THEME_KEY, clean);
    return true;
  } catch {
    return false;
  }
}

/**
 * Tiny inline script for <head>: applies a saved choice before the first paint, so a returning
 * visitor never sees a flash of the wrong theme. It must stay self-contained (no imports).
 */
export const themeInitScript =
  `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

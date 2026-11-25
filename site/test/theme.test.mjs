import assert from 'node:assert/strict';
import test from 'node:test';
import { THEME_KEY, applyTheme, loadTheme, parseTheme, saveTheme, themeInitScript } from '../src/lib/theme.mjs';

/** A tiny in-memory stand-in for localStorage. */
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}
const throwingStorage = {
  getItem() { throw new Error('SecurityError'); },
  setItem() { throw new Error('QuotaExceededError'); },
  removeItem() { throw new Error('SecurityError'); },
};

test('parseTheme: light and dark pass through; anything else means auto', () => {
  assert.equal(parseTheme('light'), 'light');
  assert.equal(parseTheme('dark'), 'dark');
  for (const bad of [null, undefined, '', 'auto', 'DARK', ' dark', 'blue', 42, {}]) {
    assert.equal(parseTheme(bad), 'auto', `parseTheme(${JSON.stringify(bad)})`);
  }
});

test('applyTheme: sets data-theme for light/dark and removes it for auto or junk', () => {
  const root = { dataset: {} };
  assert.equal(applyTheme(root, 'dark'), 'dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(applyTheme(root, 'light'), 'light');
  assert.equal(root.dataset.theme, 'light');
  assert.equal(applyTheme(root, 'auto'), 'auto');
  assert.equal('theme' in root.dataset, false);
  root.dataset.theme = 'dark';
  assert.equal(applyTheme(root, 'junk'), 'auto');
  assert.equal('theme' in root.dataset, false);
});

test('loadTheme: reads the saved choice; missing, invalid, blocked or absent storage means auto', () => {
  assert.equal(loadTheme(fakeStorage({ [THEME_KEY]: 'dark' })), 'dark');
  assert.equal(loadTheme(fakeStorage({ [THEME_KEY]: 'light' })), 'light');
  assert.equal(loadTheme(fakeStorage()), 'auto');
  assert.equal(loadTheme(fakeStorage({ [THEME_KEY]: 'neon' })), 'auto');
  assert.equal(loadTheme(throwingStorage), 'auto');
  assert.equal(loadTheme(null), 'auto');
});

test('saveTheme: stores light/dark, removes the key for auto, and never throws', () => {
  const s = fakeStorage();
  assert.equal(saveTheme(s, 'dark'), true);
  assert.equal(s.data[THEME_KEY], 'dark');
  assert.equal(saveTheme(s, 'light'), true);
  assert.equal(s.data[THEME_KEY], 'light');
  assert.equal(saveTheme(s, 'auto'), true);
  assert.equal(THEME_KEY in s.data, false);
  s.data[THEME_KEY] = 'dark';
  assert.equal(saveTheme(s, 'junk'), true, 'junk is treated as auto');
  assert.equal(THEME_KEY in s.data, false);
  assert.equal(saveTheme(throwingStorage, 'dark'), false);
  assert.equal(saveTheme(null, 'dark'), false);
});

/** Run the pre-paint snippet against fake document/localStorage objects. */
function runInit(localStorage) {
  const document = { documentElement: { dataset: {} } };
  new Function('document', 'localStorage', themeInitScript)(document, localStorage);
  return document.documentElement.dataset;
}

test('themeInitScript: applies a saved light/dark choice before paint', () => {
  assert.equal(runInit(fakeStorage({ [THEME_KEY]: 'dark' })).theme, 'dark');
  assert.equal(runInit(fakeStorage({ [THEME_KEY]: 'light' })).theme, 'light');
});

test('themeInitScript: ignores a missing or invalid value and never throws when storage is blocked', () => {
  assert.equal('theme' in runInit(fakeStorage()), false);
  assert.equal('theme' in runInit(fakeStorage({ [THEME_KEY]: 'neon' })), false);
  assert.doesNotThrow(() => runInit(throwingStorage));
  assert.equal('theme' in runInit(throwingStorage), false);
});

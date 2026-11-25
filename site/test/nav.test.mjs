import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNav } from '../src/lib/nav.mjs';

const plain = (p) => p;
const project = (category, slug) => ({ category, slug });

test('buildNav: no projects gives Home and About only, with Home active', () => {
  const nav = buildNav([], { current: 'home', href: plain });
  assert.equal(nav.categories.length, 0);
  assert.deepEqual(nav.home, { label: 'Home', href: '/', active: true });
  assert.deepEqual(nav.about, { label: 'About', href: '/about/', active: false });
});

test('buildNav: categories are sorted, titled, linked, and only the current one is active', () => {
  const projects = [project('retail', 'a'), project('fintech', 'b')];
  const nav = buildNav(projects, { current: 'category:retail', href: plain });
  assert.deepEqual(
    nav.categories.map((c) => [c.label, c.href, c.active]),
    [
      ['Fintech', '/c/fintech/', false],
      ['Retail', '/c/retail/', true],
    ],
  );
  assert.equal(nav.home.active, false);
  assert.equal(nav.about.active, false);
});

test('buildNav: several projects in one category give one entry', () => {
  const nav = buildNav([project('retail', 'a'), project('retail', 'b')], { current: 'home', href: plain });
  assert.equal(nav.categories.length, 1);
});

test('buildNav: every link goes through the href builder (GitHub Pages sub-path)', () => {
  const nav = buildNav([project('retail', 'a')], { current: 'about', href: (p) => `/repo${p}` });
  const links = [nav.home, ...nav.categories, nav.about].map((i) => i.href);
  assert.deepEqual(links, ['/repo/', '/repo/c/retail/', '/repo/about/']);
  assert.equal(nav.about.active, true);
});

test('buildNav: hyphenated category slugs become title case labels', () => {
  const nav = buildNav([project('consumer-credit', 'a')], { current: 'home', href: plain });
  assert.equal(nav.categories[0].label, 'Consumer Credit');
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const card = fs.readFileSync(new URL('../src/components/ProjectCard.astro', import.meta.url), 'utf8');

test('project card: the title is a heading and names the link, so screen readers hear it first', () => {
  assert.match(card, /<h3[^>]*class="pc-title"/);
  assert.match(card, /aria-labelledby={/);
  assert.match(card, /<h3[^>]*id={/);
});

test('sidebar: the theme control is in the desktop sidebar and in the phone menu panel', () => {
  const sidebar = fs.readFileSync(new URL('../src/components/Sidebar.astro', import.meta.url), 'utf8');
  assert.equal((sidebar.match(/<ThemeToggle\s*\/>/g) ?? []).length, 2);
});

test('base layout: the pre-paint theme snippet is injected in the head', () => {
  const base = fs.readFileSync(new URL('../src/layouts/Base.astro', import.meta.url), 'utf8');
  assert.match(base, /themeInitScript/);
});

test('charts redraw when the theme changes', () => {
  const chart = fs.readFileSync(new URL('../src/components/Chart.astro', import.meta.url), 'utf8');
  assert.match(chart, /addEventListener\('themechange'/);
});

test('project card: shows a number and a caption under the mini chart', () => {
  assert.match(card, /cardStat/);
  assert.match(card, /class="pc-stat"/);
  assert.match(card, /class="pc-caption"/);
});

test('intro: has an at-a-glance panel fed by glanceFacts', () => {
  const intro = fs.readFileSync(new URL('../src/components/Intro.astro', import.meta.url), 'utf8');
  assert.match(intro, /class="glance"/);
  const index = fs.readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
  assert.match(index, /glanceFacts/);
});

test('base layout: social preview tags come from socialMeta and a theme colour is set', () => {
  const base = fs.readFileSync(new URL('../src/layouts/Base.astro', import.meta.url), 'utf8');
  assert.match(base, /socialMeta/);
  assert.match(base, /rel="canonical"/);
  assert.match(base, /name="theme-color"/);
});

test('intro: the glance list has no aria-label (a dl has no role that announces it)', () => {
  const intro = fs.readFileSync(new URL('../src/components/Intro.astro', import.meta.url), 'utf8');
  assert.doesNotMatch(intro, /<dl[^>]*aria-label/);
});

test('project page: key takeaways sit above the charts and come from project.yaml', () => {
  const page = fs.readFileSync(new URL('../src/pages/p/[category]/[slug].astro', import.meta.url), 'utf8');
  assert.match(page, /<Takeaways\b/);
  assert.ok(page.indexOf('<Takeaways') < page.indexOf('charts.map'), 'takeaways come before the charts');
  const component = fs.readFileSync(new URL('../src/components/Takeaways.astro', import.meta.url), 'utf8');
  assert.match(component, /class="takeaways"/);
  assert.match(component, /Key takeaways/);
});

test('case study findings: each finding is a heading with its own short list', () => {
  const css = fs.readFileSync(new URL('../src/styles/site.css', import.meta.url), 'utf8');
  assert.match(css, /\.prose h3\b/);
  assert.match(css, /\.takeaways\b/);
});

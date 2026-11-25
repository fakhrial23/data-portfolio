import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { groupByCategory, loadProjects, pickFeatured } from '../src/lib/projects.mjs';

function makeRoot(projects) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-'));
  for (const { category, slug, yaml, files = {} } of projects) {
    const folder = path.join(root, category, slug);
    fs.mkdirSync(path.join(folder, 'outputs'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'project.yaml'), yaml);
    fs.writeFileSync(path.join(folder, 'case-study.md'), '## Hello');
    for (const [name, text] of Object.entries(files)) {
      fs.writeFileSync(path.join(folder, name), text);
    }
  }
  return root;
}

const chartYaml = (status) => `
title: T
status: ${status}
summary: S
charts:
  - {id: a, title: A, data: outputs/a.json, type: line, x: m, y: v}
`;

test('only published projects are returned by default', () => {
  const root = makeRoot([
    { category: 'retail', slug: 'pub', yaml: chartYaml('published'), files: { 'outputs/a.json': '[{"m":1,"v":2}]' } },
    { category: 'retail', slug: 'wip', yaml: chartYaml('draft') },
    { category: 'fintech', slug: 'ph', yaml: chartYaml('placeholder') },
  ]);
  assert.deepEqual(loadProjects({ projectsDir: root }).map((p) => p.slug), ['pub']);
  assert.equal(loadProjects({ projectsDir: root, includeUnpublished: true }).length, 3);
});

test('published project with a missing chart file fails the build', () => {
  const root = makeRoot([{ category: 'retail', slug: 'bad', yaml: chartYaml('published') }]);
  assert.throws(() => loadProjects({ projectsDir: root }), /data file is missing/);
});

test('draft with missing chart data is skipped, not fatal; markdown becomes html', () => {
  const root = makeRoot([{ category: 'retail', slug: 'wip', yaml: chartYaml('draft') }]);
  const [project] = loadProjects({ projectsDir: root, includeUnpublished: true });
  assert.equal(project.charts.length, 0);
  assert.match(project.caseStudyHtml, /<h2[^>]*>Hello<\/h2>/);
});

test('chart data path cannot escape the project folder', () => {
  const root = makeRoot([
    {
      category: 'retail',
      slug: 'evil',
      yaml: chartYaml('published').replace('outputs/a.json', '../../../secret.json'),
    },
  ]);
  assert.throws(() => loadProjects({ projectsDir: root }), /data file is missing/);
});

test('projects group by category', () => {
  const groups = groupByCategory([
    { category: 'a', slug: '1' },
    { category: 'b', slug: '2' },
    { category: 'a', slug: '3' },
  ]);
  assert.deepEqual([...groups.keys()], ['a', 'b']);
  assert.equal(groups.get('a').length, 2);
});

const kpiYaml = (status, extra = '') => `
title: T
status: ${status}
featured: true
headline: H
summary: S
kpis:
  - {label: Growth, file: outputs/a.json, column: v, agg: change_pct, format: percent${extra}}
charts:
  - {id: a, title: A, data: outputs/a.json, type: line, x: m, y: v}
`;

test('KPIs are computed from the output JSON, with quality report and toc attached', () => {
  const root = makeRoot([
    {
      category: 'retail',
      slug: 'k',
      yaml: kpiYaml('published'),
      files: {
        'outputs/a.json': '[{"m":1,"v":100},{"m":2,"v":125}]',
        'outputs/quality.json': '{"checks": 9, "passed": 9}',
      },
    },
  ]);
  const [project] = loadProjects({ projectsDir: root });
  assert.equal(project.featured, true);
  assert.equal(project.kpis[0].display, '25.0%');
  assert.deepEqual(project.quality, { checks: 9, passed: 9 });
  assert.deepEqual(project.toc, [{ id: 'hello', text: 'Hello' }]);
  assert.equal(pickFeatured([project]), project);
});

test('published KPI with a missing file or no numeric values fails the build', () => {
  const missing = makeRoot([{ category: 'retail', slug: 'm', yaml: kpiYaml('published') }]);
  assert.throws(() => loadProjects({ projectsDir: missing }), /data file is missing/);
  const empty = makeRoot([
    { category: 'retail', slug: 'e', yaml: kpiYaml('published'), files: { 'outputs/a.json': '[{"m":1,"v":"x"}]' } },
  ]);
  assert.throws(() => loadProjects({ projectsDir: empty }), /no numeric 'v' values/);
});

test('draft KPI with missing data is skipped; no featured project gives null', () => {
  const root = makeRoot([{ category: 'retail', slug: 'd', yaml: kpiYaml('draft') }]);
  const [project] = loadProjects({ projectsDir: root, includeUnpublished: true });
  assert.deepEqual(project.kpis, []);
  assert.equal(pickFeatured([{ featured: false }]), null);
});

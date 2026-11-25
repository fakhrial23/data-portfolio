// Reads ../projects at build time. The Python side (shared/projects.py) validates the same
// project.yaml contract; here we only read, compute display values, and hide anything that
// must not be published.
import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import YAML from 'yaml';
import { addHeadingIds, aggregate, formatValue } from './format.mjs';

export const PROJECTS_DIR =
  process.env.PROJECTS_DIR || path.resolve(process.cwd(), '..', 'projects');

const VISIBLE_ALWAYS = ['published'];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function dirs(parent) {
  if (!fs.existsSync(parent)) return [];
  return fs
    .readdirSync(parent, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !/^[._]/.test(d.name))
    .map((d) => d.name)
    .sort();
}

function insideFolder(folder, relative) {
  const target = path.resolve(folder, relative ?? '');
  return target.startsWith(folder + path.sep) ? target : null;
}

/** Compute the headline numbers from output JSON, never from typed-in values. */
function computeKpis(meta, folder, where, strict) {
  const kpis = [];
  for (const kpi of meta.kpis ?? []) {
    const file = insideFolder(folder, kpi.file);
    if (!file || !fs.existsSync(file)) {
      if (strict) throw new Error(`${where}: KPI '${kpi.label}' data file is missing`);
      continue;
    }
    const value = aggregate(readJson(file), kpi.column, kpi.agg);
    if (value === null && strict) {
      throw new Error(`${where}: KPI '${kpi.label}' has no numeric '${kpi.column}' values`);
    }
    kpis.push({
      label: kpi.label,
      value,
      display: formatValue(value, kpi.format, { currency: kpi.currency, decimals: kpi.decimals }),
      note: kpi.note ?? '',
    });
  }
  return kpis;
}

/**
 * @param {{projectsDir?: string, includeUnpublished?: boolean}} options
 *   includeUnpublished: also return draft/placeholder projects (local dev only).
 */
export function loadProjects({ projectsDir = PROJECTS_DIR, includeUnpublished = false } = {}) {
  const projects = [];
  for (const category of dirs(projectsDir)) {
    for (const slug of dirs(path.join(projectsDir, category))) {
      const folder = path.join(projectsDir, category, slug);
      const metaFile = path.join(folder, 'project.yaml');
      if (!fs.existsSync(metaFile)) continue;

      const meta = YAML.parse(fs.readFileSync(metaFile, 'utf8')) ?? {};
      const status = meta.status ?? 'draft';
      if (!includeUnpublished && !VISIBLE_ALWAYS.includes(status)) continue;
      const strict = status === 'published';
      const where = `${category}/${slug}`;

      const charts = [];
      for (const chart of meta.charts ?? []) {
        const dataFile = insideFolder(folder, chart.data);
        if (!dataFile || !fs.existsSync(dataFile)) {
          if (strict) throw new Error(`${where}: chart '${chart.id}' data file is missing`);
          continue; // unfinished draft: skip charts that have no data yet
        }
        charts.push({ ...chart, rows: readJson(dataFile) });
      }

      const caseFile = path.join(folder, 'case-study.md');
      const rawHtml = fs.existsSync(caseFile)
        ? marked.parse(fs.readFileSync(caseFile, 'utf8'), { async: false })
        : '';
      const { html: caseStudyHtml, toc } = addHeadingIds(rawHtml);

      const qualityFile = path.join(folder, 'outputs', 'quality.json');
      const quality = fs.existsSync(qualityFile) ? readJson(qualityFile) : null;

      projects.push({
        category,
        slug,
        status,
        featured: meta.featured === true,
        meta,
        charts,
        kpis: computeKpis(meta, folder, where, strict),
        caseStudyHtml,
        toc,
        quality,
      });
    }
  }
  return projects;
}

export function groupByCategory(projects) {
  const groups = new Map();
  for (const p of projects) {
    if (!groups.has(p.category)) groups.set(p.category, []);
    groups.get(p.category).push(p);
  }
  return groups;
}

/** The project marked `featured`, else none. (The home page lists it first; see orderProjects in home.mjs.) */
export function pickFeatured(projects) {
  return projects.find((p) => p.featured) ?? null;
}

export function titleCase(slug) {
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

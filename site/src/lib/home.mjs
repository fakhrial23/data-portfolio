// Home page helpers. Pure: no Astro or env imports, so they can be tested directly.

/** Featured project first, then category, then slug. Returns a new array. */
export function orderProjects(projects) {
  return [...projects].sort(
    (a, b) =>
      Number(b.featured === true) - Number(a.featured === true) ||
      a.category.localeCompare(b.category) ||
      a.slug.localeCompare(b.slug),
  );
}

/** Contact buttons for the introduction card: only the fields that are filled in. */
export function introLinks(profile) {
  const clean = (value) => (typeof value === 'string' ? value.trim() : '');
  const links = [];
  if (clean(profile.linkedin)) links.push({ label: 'LinkedIn', href: clean(profile.linkedin) });
  if (clean(profile.github)) links.push({ label: 'GitHub', href: clean(profile.github) });
  if (clean(profile.email)) links.push({ label: 'Email', href: `mailto:${clean(profile.email)}` });
  return links;
}

/**
 * Card text: an explicit `card_summary` wins; otherwise the featured project leads with its
 * one-sentence finding and the rest with their summary.
 */
export function cardSummary(project) {
  const own = typeof project.meta?.card_summary === 'string' ? project.meta.card_summary.trim() : '';
  if (own) return own;
  const headline = typeof project.meta?.headline === 'string' ? project.meta.headline.trim() : '';
  if (project.featured === true && headline) return headline;
  return project.meta?.summary ?? '';
}

const plural = (n, one, many) => (n === 1 ? one : many);

/**
 * "At a glance" facts for the introduction card, counted from the loaded projects (never typed).
 * A fact that is zero is left out. Order: projects, public datasets, data checks passed.
 */
export function glanceFacts(projects) {
  const datasets = new Set(
    projects
      .map((p) => (typeof p.meta?.dataset?.name === 'string' ? p.meta.dataset.name.trim().toLowerCase() : ''))
      .filter(Boolean),
  );
  const passed = projects.reduce(
    (sum, p) => sum + (Number.isFinite(p.quality?.passed) ? p.quality.passed : 0),
    0,
  );
  return [
    { label: plural(projects.length, 'Project', 'Projects'), value: projects.length },
    { label: plural(datasets.size, 'Public dataset', 'Public datasets'), value: datasets.size },
    { label: plural(passed, 'Data check passed', 'Data checks passed'), value: passed },
  ].filter((fact) => fact.value > 0);
}

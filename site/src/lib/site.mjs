import { loadProjects } from './projects.mjs';

// Unfinished projects (draft/placeholder) show only on a local dev server or when
// SHOW_UNPUBLISHED=1, never on a normal production build.
export const includeUnpublished =
  import.meta.env.DEV || process.env.SHOW_UNPUBLISHED === '1';

export const getProjects = () => loadProjects({ includeUnpublished });

/** Join a path onto the configured base (for GitHub Pages sub-paths). */
export function url(p = '') {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${String(p).replace(/^\//, '')}`;
}

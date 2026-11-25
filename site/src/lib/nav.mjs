// Sidebar model. Pure: no Astro or env imports, so it can be tested and reused on every page.
import { groupByCategory, titleCase } from './projects.mjs';

/**
 * @param {{category: string}[]} projects
 * @param {{current: string, href: (path: string) => string}} options
 *   current: 'home' | 'about' | `category:<slug>`
 *   href: turns a site path like '/about/' into a link (adds the GitHub Pages base)
 * @returns {{home: NavItem, categories: NavItem[], about: NavItem}}
 *   NavItem = { label: string, href: string, active: boolean }
 */
export function buildNav(projects, { current, href }) {
  const categories = [...groupByCategory(projects).keys()].sort().map((slug) => ({
    label: titleCase(slug),
    href: href(`/c/${slug}/`),
    active: current === `category:${slug}`,
  }));
  return {
    home: { label: 'Home', href: href('/'), active: current === 'home' },
    categories,
    about: { label: 'About', href: href('/about/'), active: current === 'about' },
  };
}

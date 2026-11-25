// Builds the HTML for the social-preview image (public/og.png) from src/data/profile.json.
// The image is a snapshot: re-render it whenever name, role, headline or skills change.
//
//   node tools/og-card.mjs          writes tools/.og-card.html (git-ignored)
//   then serve the site/ folder with any static server (the template loads Inter from node_modules,
//   and the test browser blocks file://) and take a 1200x630 screenshot of /tools/.og-card.html,
//   e.g. with playwright-cli:
//     playwright-cli open about:blank; playwright-cli resize 1200 630
//     playwright-cli goto http://localhost:4400/tools/.og-card.html
//     playwright-cli screenshot --filename <abs path>/site/public/og.png
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const escapeHtml = (text) =>
  String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Fill the template's {{placeholders}} from the profile, escaping all text. */
export function renderOgCard(profile, template) {
  const skills = (profile.skills ?? []).map((s) => `<li class="chip">${escapeHtml(s)}</li>`).join('');
  const values = {
    name: escapeHtml(profile.name),
    role: escapeHtml(profile.role),
    headline: escapeHtml(profile.headline || profile.tagline),
    skills,
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '');
}

const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const profile = JSON.parse(fs.readFileSync(path.join(here, '../src/data/profile.json'), 'utf8'));
  const template = fs.readFileSync(path.join(here, 'og-card.template.html'), 'utf8');
  const out = path.join(here, '.og-card.html');
  fs.writeFileSync(out, renderOgCard(profile, template));
  console.log(`wrote ${out}`);
}

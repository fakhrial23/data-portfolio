import { defineConfig } from 'astro/config';

// For GitHub Pages project sites set at build time, e.g.
//   SITE_URL=https://<user>.github.io SITE_BASE=/data-portfolio npm run build
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
});

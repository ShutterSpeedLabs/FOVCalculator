import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Default: GitHub Pages project site
//   https://shutterspeedlabs.github.io/FOVCalculator/
// Hostinger (subdomain root) build:
//   SITE_URL=https://fovlab.shutterspeedlabs.com SITE_BASE=/
const site = process.env.SITE_URL ?? 'https://shutterspeedlabs.github.io';
const base = process.env.SITE_BASE ?? '/FOVCalculator';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  integrations: [sitemap()],
});

import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Deployed to GitHub Pages project site:
//   https://shutterspeedlabs.github.io/FOVCalculator/
// To move to a custom domain later, set `site` (and drop `base`).
export default defineConfig({
  site: 'https://shutterspeedlabs.github.io',
  base: '/FOVCalculator',
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  integrations: [sitemap()],
});

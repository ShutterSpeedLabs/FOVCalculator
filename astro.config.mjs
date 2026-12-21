import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Deployed to the GitHub Pages project site:
//   https://shutterspeedlabs.github.io/FOVCalculator/
// The move to https://fovlab.shutterspeedlabs.com/ needs its DNS CNAME first;
// once the custom domain is configured, set `site` to the domain and drop `base`.
export default defineConfig({
  site: 'https://shutterspeedlabs.github.io',
  base: '/FOVCalculator',
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  integrations: [sitemap()],
});

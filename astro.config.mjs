import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Deployed to GitHub Pages with the custom domain in public/CNAME:
//   https://fovlab.shutterspeedlabs.com/
// The site is served at the domain root, so there is no `base` path.
export default defineConfig({
  site: 'https://fovlab.shutterspeedlabs.com',
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  integrations: [sitemap()],
});

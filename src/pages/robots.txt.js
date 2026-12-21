/* Generated so the sitemap URL follows whichever host/base this build targets. */
export function GET({ site }) {
  const raw = import.meta.env.BASE_URL;
  const base = raw.endsWith('/') ? raw : raw + '/';
  const origin = site ?? new URL('https://shutterspeedlabs.github.io');
  const sitemap = new URL(base + 'sitemap-index.xml', origin).href;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

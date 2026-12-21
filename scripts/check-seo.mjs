/* SEO/meta sanity check for the built site.
   Verifies canonical URLs, robots directives, unique titles/descriptions,
   Open Graph URLs and the sitemap against the files in dist/. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = 'dist';
if (!existsSync(dist)) {
  console.error('No dist/ found - run `npm run build` first.');
  process.exit(1);
}

const pages = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.html')) pages.push(path);
  }
}
walk(dist);

const problems = [];
const titles = new Map();
const descriptions = new Map();
let indexable = 0;

const meta = (html, re) => html.match(re)?.[1] ?? null;

for (const file of pages) {
  const rel = relative(dist, file).split(sep).join('/');
  const html = readFileSync(file, 'utf8');
  const is404 = rel === '404.html';
  const canonical = meta(html, /<link rel="canonical" href="([^"]+)"/);
  const robots = meta(html, /<meta name="robots" content="([^"]+)"/);
  const title = meta(html, /<title>([^<]*)<\/title>/);
  const description = meta(html, /<meta name="description" content="([^"]+)"/);
  const ogUrl = meta(html, /<meta property="og:url" content="([^"]+)"/);

  if (!title) problems.push(`${rel}: missing <title>`);
  if (!description) problems.push(`${rel}: missing meta description`);

  if (is404) {
    if (canonical) problems.push(`${rel}: the 404 page should not have a canonical URL`);
    if (!robots?.includes('noindex')) problems.push(`${rel}: the 404 page should be noindex`);
  } else {
    indexable++;
    if (!robots?.includes('index')) problems.push(`${rel}: should be indexable`);
    if (!canonical) {
      problems.push(`${rel}: missing canonical URL`);
    } else {
      const path = new URL(canonical).pathname;
      const expected = '/' + rel.replace(/index\.html$/, '');
      if (!path.endsWith(expected)) problems.push(`${rel}: canonical ${path} does not match /…${expected}`);
      if (ogUrl && ogUrl !== canonical) problems.push(`${rel}: og:url ${ogUrl} != canonical ${canonical}`);
    }
  }

  if (title) {
    if (titles.has(title)) problems.push(`${rel}: duplicate title also used by ${titles.get(title)}`);
    else titles.set(title, rel);
  }
  if (description) {
    if (descriptions.has(description)) problems.push(`${rel}: duplicate description also used by ${descriptions.get(description)}`);
    else descriptions.set(description, rel);
  }
}

const sitemapFile = join(dist, 'sitemap-0.xml');
if (!existsSync(sitemapFile)) {
  problems.push('missing sitemap-0.xml');
} else {
  const locs = readFileSync(sitemapFile, 'utf8').match(/<loc>/g)?.length ?? 0;
  if (locs !== indexable) problems.push(`sitemap has ${locs} URLs but ${indexable} indexable pages were built`);
}

if (problems.length) {
  console.error(`SEO check failed (${problems.length}):`);
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
console.log(`SEO check passed: ${indexable} indexable pages, unique titles/descriptions, canonical + sitemap consistent.`);

/* Internal link check for the built site.
   Walks every HTML file in dist/, extracts href/src, and verifies that each
   internal target exists as a file (with index.html / .html fallbacks).
   External URLs are not fetched here, so this runs offline and fast. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';

const dist = resolve('dist');
const pages = [];

// The build can live under a base path (e.g. /FOVCalculator on a project site);
// strip it so absolute hrefs map onto files in dist/.
const config = readFileSync('astro.config.mjs', 'utf8');
const baseMatch = config.match(/base:\s*'([^']*)'/);
const base = (baseMatch?.[1] ?? '/').replace(/\/$/, '');

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.html')) pages.push(path);
  }
}

if (!existsSync(dist)) {
  console.error('No dist/ found - run `npm run build` first.');
  process.exit(1);
}
walk(dist);

const missing = new Set();
const checked = new Set();

for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const raw = match[1].trim();
    if (!raw || raw.startsWith('#')) continue;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) continue; // external, mailto, data, javascript

    const clean = raw.split('#')[0].split('?')[0];
    if (!clean) continue;

    let pathname = clean;
    if (pathname.startsWith('/') && base && (pathname === base || pathname.startsWith(base + '/'))) {
      pathname = pathname.slice(base.length) || '/';
    }
    const target = decodeURIComponent(pathname.startsWith('/') ? join(dist, pathname) : resolve(dirname(page), pathname));
    const candidates = [target];
    if (clean.endsWith('/') || !extname(target)) {
      candidates.push(join(target, 'index.html'), target + '.html');
    }

    checked.add(target);
    if (!candidates.some((c) => existsSync(c) && statSync(c).isFile())) {
      missing.add(`${page.replace(dist + sep, '')} -> ${raw}`);
    }
  }
}

if (missing.size) {
  console.error(`Broken internal links (${missing.size}):`);
  for (const line of missing) console.error('  ' + line);
  process.exit(1);
}

console.log(`Link check passed: ${pages.length} pages, ${checked.size} internal targets, all resolved.`);

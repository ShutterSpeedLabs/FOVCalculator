/* Per-page Open Graph cards, run after `astro build`.
   For every HTML page in dist/ it renders a 1200x630 card from the page title
   and description, saves dist/og/<slug>.png and points og:image / twitter:image
   (and their alt text) at the new file. The 404 page keeps the default card. */
import sharp from 'sharp';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { ACCENT, ACCENT_2, BG, mark, grad, badge, esc } from './lib/brand.mjs';

const dist = 'dist';

const pages = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.html')) pages.push(path);
  }
}
walk(dist);
mkdirSync(join(dist, 'og'), { recursive: true });

function wrapLines(text, maxChars) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fitTitle(title) {
  for (const size of [78, 64, 54, 46]) {
    const lines = wrapLines(title, Math.floor(1016 / (0.58 * size)));
    // Prefer two big lines; only allow three at the smallest size.
    if (lines.length <= (size >= 54 ? 2 : 3)) return { size, lines };
  }
  return { size: 46, lines: wrapLines(title, Math.floor(1016 / (0.58 * 46))).slice(0, 3) };
}

function eyebrowFor(rel) {
  if (rel === 'index.html') return 'CALCULATOR';
  if (rel.startsWith('tools/')) return 'TOOLS';
  if (rel.startsWith('method/')) return 'METHODOLOGY';
  if (rel.startsWith('privacy/')) return 'PRIVACY';
  return 'FOVLAB';
}

function card({ title, description, url, eyebrow }) {
  const t = fitTitle(title);
  const titleTop = 288;
  const titleStep = t.size * 1.16;
  const titleBottom = titleTop + (t.lines.length - 1) * titleStep;
  const descSize = 26;
  const allDesc = wrapLines(description, Math.floor(1016 / (0.5 * descSize)));
  const descLines = allDesc.slice(0, 2);
  if (allDesc.length > 2) descLines[1] += '…';
  const descTop = titleBottom + 72;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${grad('g')}
    <radialGradient id="glowA" cx="0.85" cy="0.05" r="0.7"><stop offset="0" stop-color="${ACCENT}" stop-opacity="0.22"/><stop offset="1" stop-color="${ACCENT}" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowB" cx="0.05" cy="0.1" r="0.6"><stop offset="0" stop-color="${ACCENT_2}" stop-opacity="0.14"/><stop offset="1" stop-color="${ACCENT_2}" stop-opacity="0"/></radialGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="${ACCENT}" stroke-opacity="0.06" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="${BG}"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glowA)"/>
  <rect width="1200" height="630" fill="url(#glowB)"/>

  <g transform="translate(1040 290)" opacity="0.45">
    <circle r="180" fill="none" stroke="${ACCENT}" stroke-opacity="0.18" stroke-width="1.5"/>
    <circle r="122" fill="none" stroke="${ACCENT_2}" stroke-opacity="0.16" stroke-width="1.5" stroke-dasharray="3 9"/>
    <circle r="64" fill="none" stroke="${ACCENT}" stroke-opacity="0.2" stroke-width="1.5"/>
    <path d="M-220 0h66M150 0h66M0 -220v66M0 150v66" stroke="${ACCENT}" stroke-opacity="0.3" stroke-width="1.5"/>
    <circle r="4" fill="${ACCENT_2}" fill-opacity="0.6"/>
  </g>

  <g transform="translate(92 78) scale(1.4)">
    ${badge(11)}
    ${mark}
  </g>
  <text x="178" y="130" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="32" font-weight="700" fill="#e9effa">FOV<tspan fill="${ACCENT_2}">Lab</tspan></text>

  <text x="1108" y="120" text-anchor="end" font-family="Consolas, monospace" font-size="19" letter-spacing="4" fill="#7d8ea9">${esc(eyebrow)}</text>

  ${t.lines.map((line, i) => `<text x="92" y="${titleTop + i * titleStep}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="${t.size}" font-weight="800" fill="#e9effa" letter-spacing="-2">${esc(line)}</text>`).join('\n  ')}

  ${descLines.map((line, i) => `<text x="94" y="${descTop + i * descSize * 1.45}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="${descSize}" font-weight="500" fill="#b7c4da">${esc(line)}</text>`).join('\n  ')}

  <line x1="92" y1="536" x2="1108" y2="536" stroke="#1e2b45" stroke-width="1"/>
  <text x="92" y="582" font-family="Consolas, monospace" font-size="19" fill="#5d6f8b">${esc(url.replace(/^https?:\/\//, ''))}</text>
  <text x="1108" y="582" text-anchor="end" font-family="Consolas, monospace" font-size="19" fill="#5d6f8b">100% client-side</text>
</svg>`;
}

let generated = 0;
for (const file of pages) {
  const rel = relative(dist, file).split(sep).join('/');
  if (rel === '404.html') continue;

  let html = readFileSync(file, 'utf8');
  const rawTitle = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? 'FOVLab';
  const pageName = rawTitle.startsWith('FOVLab')
    ? rawTitle.replace(/^FOVLab\s*·\s*/, '').replace(/\s*·\s*FOVLab$/, '')
    : rawTitle.split(' · ')[0];
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? '';
  const oldImage = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  const pageUrl = html.match(/<meta property="og:url" content="([^"]+)"/)?.[1] ?? '';
  if (!oldImage || !pageUrl) continue;

  const slug = rel.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/+$/, '').split('/').filter(Boolean).join('-') || 'home';
  const basePath = (process.env.SITE_BASE ?? '/FOVCalculator').replace(/\/$/, '');
  const newImage = new URL(pageUrl).origin + basePath + '/og/' + slug + '.png';

  const svg = card({ title: pageName, description, url: pageUrl, eyebrow: eyebrowFor(rel) });
  await sharp(Buffer.from(svg)).png().toFile(join(dist, 'og', slug + '.png'));

  html = html.split(oldImage).join(newImage);
  html = html.split('content="FOVLab - EO/IR sensor performance and optics calculators"')
    .join(`content="${esc(pageName)} - FOVLab"`);
  writeFileSync(file, html);
  generated++;
}

console.log(`OG cards generated: ${generated} pages -> dist/og/`);

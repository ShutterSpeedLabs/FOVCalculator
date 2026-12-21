/* Generates the favicon, PNG icons and the Open Graph card from one vector mark.
   Run with: node scripts/generate-assets.mjs */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const out = 'public';
await mkdir(out, { recursive: true });

const ACCENT = '#4f8cff';
const ACCENT_2 = '#22d3ee';
const SURFACE_2 = '#111826';
const BORDER_STRONG = '#2a3850';
const BG = '#080b12';

// Same artwork as src/components/Logo.astro, in a 48-unit space.
const mark = `
  <path d="M6 15 15.5 21M6 24h9.5M6 33l9.5-6" stroke="url(#g)" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
  <circle cx="24" cy="24" r="8.5" stroke="url(#g)" stroke-width="1.7" fill="none"/>
  <rect x="19.4" y="19.4" width="4" height="4" rx="1" fill="url(#g)"/>
  <rect x="24.6" y="19.4" width="4" height="4" rx="1" fill="url(#g)" opacity="0.7"/>
  <rect x="19.4" y="24.6" width="4" height="4" rx="1" fill="url(#g)" opacity="0.7"/>
  <rect x="24.6" y="24.6" width="4" height="4" rx="1" fill="url(#g)" opacity="0.45"/>
  <path d="M32.5 24h1v-4h2.5v8h2.5v-4h1" stroke="${ACCENT_2}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;

const grad = (id) => `<linearGradient id="${id}" x1="6" y1="24" x2="40" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${ACCENT}"/><stop offset="1" stop-color="${ACCENT_2}"/></linearGradient>`;

const badge = (rx) => `<rect x="1" y="1" width="46" height="46" rx="${rx}" fill="${SURFACE_2}" stroke="${BORDER_STRONG}"/>`;

// Artwork bounds in the 48-unit space, used to centre the mark inside icons.
const ART = { x: 6, y: 11, w: 33.5, h: 22 };

function iconSVG({ size, rounded, padding }) {
  const inner = 48 * (1 - padding * 2);
  const k = Math.min(inner / ART.w, inner / ART.h);
  const tx = 24 - k * (ART.x + ART.w / 2);
  const ty = 24 - k * (ART.y + ART.h / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">
    <defs>${grad('g')}</defs>
    ${badge(rounded ? 11 : 0)}
    <g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k.toFixed(3)})">${mark}</g>
  </svg>`;
}

await sharp(Buffer.from(iconSVG({ size: 180, rounded: false, padding: 0.1 }))).png().toFile(`${out}/apple-touch-icon.png`);
await sharp(Buffer.from(iconSVG({ size: 192, rounded: true, padding: 0.08 }))).png().toFile(`${out}/icon-192.png`);
await sharp(Buffer.from(iconSVG({ size: 512, rounded: true, padding: 0.08 }))).png().toFile(`${out}/icon-512.png`);
await sharp(Buffer.from(iconSVG({ size: 512, rounded: false, padding: 0.19 }))).png().toFile(`${out}/icon-maskable-512.png`);
await writeFile(`${out}/favicon.svg`, iconSVG({ size: 48, rounded: true, padding: 0.06 }));

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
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

  <g transform="translate(1080 300)" opacity="0.5">
    <circle r="190" fill="none" stroke="${ACCENT}" stroke-opacity="0.18" stroke-width="1.5"/>
    <circle r="130" fill="none" stroke="${ACCENT_2}" stroke-opacity="0.16" stroke-width="1.5" stroke-dasharray="3 9"/>
    <circle r="70" fill="none" stroke="${ACCENT}" stroke-opacity="0.2" stroke-width="1.5"/>
    <path d="M-230 0h70M160 0h70M0 -230v70M0 160v70" stroke="${ACCENT}" stroke-opacity="0.3" stroke-width="1.5"/>
    <circle r="4" fill="${ACCENT_2}" fill-opacity="0.6"/>
  </g>

  <g transform="translate(92 88) scale(2.1)">
    ${badge(11)}
    ${mark}
  </g>

  <text x="92" y="330" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="92" font-weight="800" fill="#e9effa" letter-spacing="-3">FOV<tspan fill="${ACCENT_2}">Lab</tspan></text>
  <text x="94" y="392" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="34" font-weight="600" fill="#b7c4da">EO/IR Sensor Performance Calculator</text>
  <text x="94" y="444" font-family="Consolas, monospace" font-size="21" fill="#7d8ea9">FOV · IFOV · STANAG 4347 D/R/I · Annex A/B MRTD · Johnson criteria</text>

  <g font-family="Consolas, monospace" font-size="18" fill="#b7c4da">
    <rect x="94" y="500" width="188" height="44" rx="22" fill="#0c1322" stroke="#1e2b45"/>
    <circle cx="118" cy="522" r="5" fill="#34d399"/>
    <text x="134" y="528">100% client-side</text>
    <rect x="296" y="500" width="176" height="44" rx="22" fill="#0c1322" stroke="#1e2b45"/>
    <text x="320" y="528">STANAG 4347</text>
    <rect x="486" y="500" width="196" height="44" rx="22" fill="#0c1322" stroke="#1e2b45"/>
    <text x="510" y="528">Johnson criteria</text>
  </g>

  <text x="94" y="592" font-family="Consolas, monospace" font-size="16" fill="#5d6f8b">shutterspeedlabs.github.io/FOVCalculator</text>
</svg>`;

await sharp(Buffer.from(og)).png().toFile(`${out}/og-image.png`);

/* favicon.ico: ICO container with an embedded 32×32 PNG */
const icoPng = await sharp(Buffer.from(iconSVG({ size: 32, rounded: true, padding: 0.04 }))).png().toBuffer();
const ico = Buffer.alloc(22);
ico.writeUInt16LE(0, 0);      // reserved
ico.writeUInt16LE(1, 2);      // type: icon
ico.writeUInt16LE(1, 4);      // image count
ico[6] = 32;                 // width
ico[7] = 32;                 // height
ico[8] = 0;                  // colour count
ico[9] = 0;                  // reserved
ico.writeUInt16LE(1, 10);     // planes
ico.writeUInt16LE(32, 12);    // bit depth
ico.writeUInt32LE(icoPng.length, 14);
ico.writeUInt32LE(22, 18);    // offset
await writeFile(`${out}/favicon.ico`, Buffer.concat([ico, icoPng]));

console.log('assets generated');

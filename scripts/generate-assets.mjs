/* Generates PNG icons and the Open Graph card from vector sources.
   Run with: node scripts/generate-assets.mjs */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const out = 'public';
await mkdir(out, { recursive: true });

const mark = `
  <circle cx="20" cy="20" r="10.5" stroke="url(#g)" stroke-width="2" fill="none"/>
  <circle cx="20" cy="20" r="4.2" stroke="url(#g)" stroke-width="1.4" opacity="0.85" fill="none"/>
  <path d="M20 4.5v6M20 29.5v6M4.5 20h6M29.5 20h6" stroke="url(#g)" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="20" cy="20" r="1.4" fill="#22d3ee"/>
  <path d="M11 6.5 14.5 11M29 6.5 25.5 11" stroke="#22d3ee" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>`;

const grad = (id) => `<linearGradient id="${id}" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4f8cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>`;

function iconSVG({ size, rounded, padding }) {
  const s = 40 / (1 - padding * 2);
  const offset = 40 * padding;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 40 40">
    <defs>${grad('g')}</defs>
    <rect width="40" height="40" rx="${rounded ? 9 : 0}" fill="#0c1322"/>
    <g transform="translate(${offset} ${offset}) scale(${s})">${mark}</g>
  </svg>`;
}

await sharp(Buffer.from(iconSVG({ size: 180, rounded: false, padding: 0.12 }))).png().toFile(`${out}/apple-touch-icon.png`);
await sharp(Buffer.from(iconSVG({ size: 192, rounded: true, padding: 0.08 }))).png().toFile(`${out}/icon-192.png`);
await sharp(Buffer.from(iconSVG({ size: 512, rounded: true, padding: 0.08 }))).png().toFile(`${out}/icon-512.png`);
await sharp(Buffer.from(iconSVG({ size: 512, rounded: false, padding: 0.19 }))).png().toFile(`${out}/icon-maskable-512.png`);

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${grad('g')}
    <radialGradient id="glowA" cx="0.85" cy="0.05" r="0.7"><stop offset="0" stop-color="#4f8cff" stop-opacity="0.22"/><stop offset="1" stop-color="#4f8cff" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowB" cx="0.05" cy="0.1" r="0.6"><stop offset="0" stop-color="#22d3ee" stop-opacity="0.14"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="#4f8cff" stroke-opacity="0.06" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="#060a13"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glowA)"/>
  <rect width="1200" height="630" fill="url(#glowB)"/>

  <g transform="translate(1080 300)" opacity="0.5">
    <circle r="190" fill="none" stroke="#4f8cff" stroke-opacity="0.18" stroke-width="1.5"/>
    <circle r="130" fill="none" stroke="#22d3ee" stroke-opacity="0.16" stroke-width="1.5" stroke-dasharray="3 9"/>
    <circle r="70" fill="none" stroke="#4f8cff" stroke-opacity="0.2" stroke-width="1.5"/>
    <path d="M-230 0h70M160 0h70M0 -230v70M0 160v70" stroke="#4f8cff" stroke-opacity="0.3" stroke-width="1.5"/>
    <circle r="4" fill="#22d3ee" fill-opacity="0.6"/>
  </g>

  <g transform="translate(92 96) scale(2.3)">
    <rect x="0" y="0" width="40" height="40" rx="11" fill="#0c1322" stroke="#2c3d5e"/>
    ${mark}
  </g>

  <text x="92" y="330" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="92" font-weight="800" fill="#e9effa" letter-spacing="-3">FOV<tspan fill="#22d3ee">Lab</tspan></text>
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
const icoPng = await sharp(Buffer.from(iconSVG({ size: 32, rounded: true, padding: 0.06 }))).png().toBuffer();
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
await (await import('node:fs/promises')).writeFile(`${out}/favicon.ico`, Buffer.concat([ico, icoPng]));

console.log('assets generated');

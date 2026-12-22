/* Shared brand artwork for the build-time asset generators (icons, OG cards). */

export const ACCENT = '#4f8cff';
export const ACCENT_2 = '#22d3ee';
export const SURFACE_2 = '#111826';
export const BORDER_STRONG = '#2a3850';
export const BG = '#080b12';

// Same artwork as src/components/Logo.astro, in a 48-unit space.
export const mark = `
  <path d="M6 15 15.5 21M6 24h9.5M6 33l9.5-6" stroke="url(#g)" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
  <circle cx="24" cy="24" r="8.5" stroke="url(#g)" stroke-width="1.7" fill="none"/>
  <rect x="19.4" y="19.4" width="4" height="4" rx="1" fill="url(#g)"/>
  <rect x="24.6" y="19.4" width="4" height="4" rx="1" fill="url(#g)" opacity="0.7"/>
  <rect x="19.4" y="24.6" width="4" height="4" rx="1" fill="url(#g)" opacity="0.7"/>
  <rect x="24.6" y="24.6" width="4" height="4" rx="1" fill="url(#g)" opacity="0.45"/>
  <path d="M32.5 24h1v-4h2.5v8h2.5v-4h1" stroke="${ACCENT_2}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;

export const grad = (id) => `<linearGradient id="${id}" x1="6" y1="24" x2="40" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${ACCENT}"/><stop offset="1" stop-color="${ACCENT_2}"/></linearGradient>`;

export const badge = (rx) => `<rect x="1" y="1" width="46" height="46" rx="${rx}" fill="${SURFACE_2}" stroke="${BORDER_STRONG}"/>`;

/** Escape text for use inside SVG markup. */
export function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* Shared "System" configuration across every FOVLab tool.
   Stored in localStorage and mirrored into the URL query. */

export const SYSTEM_DEFAULTS = {
  width: 640,
  height: 480,
  pitch: 12,      // detector pitch, µm
  focal: 35,      // focal length, mm
  wavelength: 10, // µm
  range: 5,       // km
};

const STORAGE_KEY = 'fov-system';
const FIELDS = ['width', 'height', 'pitch', 'focal', 'wavelength', 'range'];

function positive(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** @typedef {{width: number, height: number, pitch: number, focal: number, wavelength: number, range: number}} SystemConfig */

/** @param {Record<string, unknown>} [input] @returns {SystemConfig} */
export function normalizeSystem(input = {}) {
  const s = /** @type {SystemConfig} */ ({});
  for (const key of FIELDS) s[key] = positive(input[key], SYSTEM_DEFAULTS[key]);
  s.width = Math.round(s.width);
  s.height = Math.round(s.height);
  return s;
}

export function readStoredSystem(storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    const raw = store?.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function writeStoredSystem(system, storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    store?.setItem(STORAGE_KEY, JSON.stringify(system));
  } catch {
    /* storage unavailable */
  }
}

export function systemFromSearch(search = '') {
  const q = new URLSearchParams(search);
  const out = {};
  const res = q.get('res');
  if (res) {
    const [w, h] = res.split(/[x×]/).map(Number);
    if (w) out.width = w;
    if (h) out.height = h;
  }
  for (const [param, key] of [['pitch', 'pitch'], ['focal', 'focal'], ['wl', 'wavelength'], ['range', 'range']]) {
    const v = q.get(param);
    if (v !== null) out[key] = Number(v);
  }
  return out;
}

/** System parameters as a query string, merged into any existing search. */
export function systemToSearch(system, search = '') {
  const q = new URLSearchParams(search);
  q.set('res', system.width + 'x' + system.height);
  q.set('pitch', String(system.pitch));
  q.set('focal', String(system.focal));
  q.set('wl', String(system.wavelength));
  q.set('range', String(system.range));
  return '?' + q.toString();
}

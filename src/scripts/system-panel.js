import {
  SYSTEM_DEFAULTS, normalizeSystem, readStoredSystem, writeStoredSystem,
  systemFromSearch, systemToSearch,
} from '../lib/system.js';

const IDS = {
  width: 'sys-width',
  height: 'sys-height',
  pitch: 'sys-pitch',
  focal: 'sys-focal',
  wavelength: 'sys-wl',
  range: 'sys-range',
};

/**
 * Hydrate the shared System panel and keep it in localStorage + the URL.
 * @param {(system: object) => void} [onChange]
 */
export function initSystemPanel(onChange) {
  const inputs = {};
  for (const [key, id] of Object.entries(IDS)) {
    const el = document.getElementById(id);
    if (el) inputs[key] = el;
  }
  let state = normalizeSystem({
    ...SYSTEM_DEFAULTS,
    ...readStoredSystem(),
    ...systemFromSearch(window.location.search),
  });
  if (!inputs.width) return { get: () => state };

  for (const [key, el] of Object.entries(inputs)) el.value = state[key];

  const derived = () => {
    const el = document.getElementById('sys-derived');
    if (!el) return;
    const ifov = ((state.pitch / 1000) / state.focal) * 1000;
    const hFov = (2 * Math.atan((state.width * state.pitch / 1000) / (2 * state.focal)) * 180) / Math.PI;
    const vFov = (2 * Math.atan((state.height * state.pitch / 1000) / (2 * state.focal)) * 180) / Math.PI;
    el.textContent = 'IFOV ' + ifov.toFixed(3) + ' mrad · FOV ' + hFov.toFixed(2) + '° × ' + vFov.toFixed(2) + '° · Nyquist ' + (1 / (2 * ifov)).toFixed(3) + ' cy/mrad';
  };

  const update = () => {
    const next = { ...state };
    for (const [key, el] of Object.entries(inputs)) {
      const n = Number(el.value);
      if (Number.isFinite(n) && n > 0) next[key] = n;
    }
    state = normalizeSystem(next);
    writeStoredSystem(state);
    try { window.history.replaceState(null, '', window.location.pathname + systemToSearch(state, window.location.search)); } catch (e) { /* ignore */ }
    derived();
    onChange?.(state);
  };

  for (const el of Object.values(inputs)) el.addEventListener('input', update);
  derived();
  onChange?.(state);
  return { get: () => state };
}

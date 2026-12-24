import {
  SYSTEM_DEFAULTS, normalizeSystem, readStoredSystem, writeStoredSystem,
  systemFromSearch, systemToSearch,
} from '../lib/system.js';
import { SENSOR_PRESETS, LENS_PRESETS, matchSensorPreset } from '../lib/presets.js';

/** Fill the preset selects once, grouped as in the library. */
function buildPresetOptions(sensorSel, lensSel) {
  if (sensorSel && sensorSel.options.length === 1) {
    for (const group of [...new Set(SENSOR_PRESETS.map((p) => p.group))]) {
      const og = document.createElement('optgroup');
      og.label = group;
      for (const p of SENSOR_PRESETS.filter((x) => x.group === group)) og.append(new Option(p.label, p.id));
      sensorSel.append(og);
    }
  }
  if (lensSel && lensSel.options.length === 1) for (const p of LENS_PRESETS) lensSel.append(new Option(p.label, p.id));
}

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
    const batch = document.documentElement.dataset.batch;
    if (!batch) writeStoredSystem(state);
    if (!batch) { try { window.history.replaceState(null, '', window.location.pathname + systemToSearch(state, window.location.search)); } catch (e) { /* ignore */ } }
    derived();
    onChange?.(state);
  };

  for (const el of Object.values(inputs)) el.addEventListener('input', update);

  // Presets: choosing one fills the System fields; editing a field shows "Custom".
  const sensorSel = document.getElementById('sys-preset-sensor');
  const lensSel = document.getElementById('sys-preset-lens');
  const note = document.getElementById('sys-preset-note');
  buildPresetOptions(sensorSel, lensSel);
  const matches = (p) => p && p.width === state.width && p.height === state.height && p.pitch === state.pitch && p.wavelength === state.wavelength;
  const syncPresets = () => {
    if (document.documentElement.dataset.batch) return; // analysis probes must not reset the chosen preset
    // Keep the preset the user picked while it still matches (several share specs).
    const chosen = SENSOR_PRESETS.find((p) => p.id === sensorSel?.value);
    const sensor = matches(chosen) ? chosen : matchSensorPreset(state);
    if (sensorSel) sensorSel.value = sensor ? sensor.id : '';
    if (lensSel) lensSel.value = LENS_PRESETS.find((p) => p.focal === state.focal)?.id ?? '';
    if (note) note.textContent = sensor ? sensor.note + (sensor.source ? ' · source: ' + sensor.source : '') : '';
  };
  const apply = (values) => {
    for (const [key, value] of Object.entries(values)) if (inputs[key]) inputs[key].value = value;
    update();
    syncPresets();
  };
  sensorSel?.addEventListener('change', () => {
    const p = SENSOR_PRESETS.find((x) => x.id === sensorSel.value);
    if (p) apply({ width: p.width, height: p.height, pitch: p.pitch, wavelength: p.wavelength });
  });
  lensSel?.addEventListener('change', () => {
    const p = LENS_PRESETS.find((x) => x.id === lensSel.value);
    if (p) apply({ focal: p.focal });
  });
  for (const el of Object.values(inputs)) el.addEventListener('input', syncPresets);
  syncPresets();
  derived();
  onChange?.(state);
  return { get: () => state };
}

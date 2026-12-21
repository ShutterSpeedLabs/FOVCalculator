import { initSystemPanel } from './system-panel.js';
import { initToolSettings } from './tool-settings.js';
import { rayleighRangeM, beamRadiusMm, divergenceMrad, peakIntensity, focusedWaistMm } from '../lib/tools.js';

const num = (id, fallback) => {
  const el = document.getElementById(id);
  const n = el && el.value.trim() !== '' ? Number(el.value) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const fmt = (v, d = 3) => {
  if (!Number.isFinite(v)) return '∞';
  if (v !== 0 && (Math.abs(v) >= 10000 || Math.abs(v) < 0.01)) return v.toExponential(2);
  return v.toFixed(d);
};

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const w0 = Math.max(0.001, num('gb-w0', 1));
  const z = Math.max(0, num('gb-z', 100));
  const power = Math.max(0, num('gb-power', 1));
  const wl = system.wavelength;

  const zR = rayleighRangeM(w0, wl);
  const w = beamRadiusMm(w0, z, zR);
  const div = divergenceMrad(w0, wl);
  const intensity = peakIntensity(w0, wl, power);
  const focus = focusedWaistMm(w0, system.focal, wl);

  document.getElementById('gb-zr').textContent = Number.isFinite(zR) ? fmt(zR, 2) + ' m' : '∞';
  document.getElementById('gb-w').textContent = fmt(w, 3) + ' mm';
  document.getElementById('gb-d').textContent = fmt(2 * w, 3) + ' mm';
  document.getElementById('gb-div').textContent = fmt(div, 3) + ' mrad';
  document.getElementById('gb-intensity').textContent = fmt(intensity, 3) + ' W/m²';
  document.getElementById('gb-focus').textContent = fmt(focus, 4) + ' mm';

  const zs = [0, zR * 0.5, zR, 2 * zR, 5 * zR, 10 * zR, z].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
  document.getElementById('gb-table').innerHTML = zs.map((d) => {
    const r = beamRadiusMm(w0, d, zR);
    const area = Math.PI * (r * 1e-3) ** 2;
    return '<tr><td>' + fmt(d, 2) + ' m</td><td>' + (zR > 0 ? (d / zR).toFixed(2) : '0') + '</td><td>' + fmt(r, 3) +
      '</td><td>' + fmt(2 * r, 3) + '</td><td>' + fmt(power / area, 3) + '</td></tr>';
  }).join('');
}

initToolSettings('gaussian-beam', ['gb-w0', 'gb-z', 'gb-power']);
const panel = initSystemPanel(render);
system = panel.get();
['gb-w0', 'gb-z', 'gb-power'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

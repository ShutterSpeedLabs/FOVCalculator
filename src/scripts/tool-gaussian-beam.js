import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { rayleighRangeM, beamRadiusMm, divergenceMrad, peakIntensity, focusedWaistMm } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 3) => formatNumber(v, d);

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
  const intensity = peakIntensity(w0, power);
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
  const gbWLens = beamRadiusMm(w0, system.focal / 1000, zR);
  explain([
    ['π × ' + fmt(w0, 3) + '² mm² / ' + fmt(wl, 3) + ' µm', Number.isFinite(zR) ? fmt(zR, 3) + ' m' : '∞'],
    [fmt(w0, 3) + ' × √(1 + (' + fmt(z, 2) + ' / ' + fmt(zR, 3) + ')²)', fmt(w, 4) + ' mm'],
    [fmt(wl, 3) + ' µm / (π × ' + fmt(w0, 3) + ' mm)', fmt(div, 4) + ' mrad'],
    ['2 × ' + fmt(power, 3) + ' W / (π × ' + fmt(w0, 3) + '² mm²)', fmt(intensity, 3) + ' W/m²'],
    [fmt(system.focal, 1) + ' mm × ' + fmt(wl, 3) + ' µm / (π × ' + fmt(gbWLens, 4) + ' mm)', fmt(focus, 5) + ' mm'],
  ]);
}

initToolSettings('gaussian-beam', ['gb-w0', 'gb-z', 'gb-power']);
const panel = initSystemPanel(render);
system = panel.get();
['gb-w0', 'gb-z', 'gb-power'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

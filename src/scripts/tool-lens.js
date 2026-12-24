import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { imageDistance, magnification, imageHeight } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 2) => formatNumber(v, d);

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const f = system.focal;
  const sM = Math.max(0.05, num('lens-object', 5));
  const hM = Math.max(0, num('lens-height', 1));
  const s = sM * 1000;
  const sp = imageDistance(f, s);
  const m = magnification(f, s);

  document.getElementById('lens-img').textContent = fmt(sp, 2) + ' mm';
  document.getElementById('lens-mag').textContent = fmt(m, 4) + '×';
  document.getElementById('lens-himg').textContent = Number.isFinite(m) ? (imageHeight(m, hM * 1000)).toFixed(3) + ' mm' : '∞';
  document.getElementById('lens-conj').textContent = Number.isFinite(sp) ? (s + sp).toFixed(1) + ' mm' : '∞';
  document.getElementById('lens-fov').textContent = Number.isFinite(m)
    ? (2 * Math.atan((hM / 2) / sM) * 180 / Math.PI).toFixed(3) + '°'
    : '0°';

  const distances = [0.5, 1, 2, 5, 10, 25, 50, 100, 1000];
  document.getElementById('lens-table').innerHTML = distances.map((d) => {
    const sMm = d * 1000;
    const spMm = imageDistance(f, sMm);
    const mag = magnification(f, sMm);
    const hi = Number.isFinite(mag) ? imageHeight(mag, hM * 1000) : Infinity;
    return '<tr><td>' + d + ' m</td><td>' + fmt(spMm, 2) + '</td><td>' + fmt(mag, 4) + '</td><td>' + fmt(hi, 3) + '</td></tr>';
  }).join('');
  explain([
    [fmt(f, 1) + ' × ' + fmt(s, 0) + ' / (' + fmt(s, 0) + ' − ' + fmt(f, 1) + ')', fmt(sp, 3) + ' mm'],
    [fmt(f, 1) + ' / (' + fmt(s, 0) + ' − ' + fmt(f, 1) + ')', fmt(m, 5) + '×'],
    [fmt(m, 5) + ' × ' + fmt(hM * 1000, 1) + ' mm', Number.isFinite(m) ? fmt(imageHeight(m, hM * 1000), 3) + ' mm' : '∞'],
    [fmt(s, 0) + ' + ' + fmt(sp, 3) + ' mm', Number.isFinite(sp) ? fmt(s + sp, 1) + ' mm' : '∞'],
  ]);
}

initToolSettings('lens', ['lens-object', 'lens-height']);
const panel = initSystemPanel(render);
system = panel.get();
['lens-object', 'lens-height'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

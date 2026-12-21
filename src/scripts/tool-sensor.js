import { initSystemPanel } from './system-panel.js';
import { initToolSettings } from './tool-settings.js';
import { sensorSizeMm, sensorSummary, imageCircleCoverage } from '../lib/tools.js';

const num = (id, fallback) => {
  const el = document.getElementById(id);
  const n = el && el.value.trim() !== '' ? Number(el.value) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '∞');

const FORMATS = [
  ['1/3"', 6.0],
  ['1/2.5"', 7.1],
  ['1/2"', 8.0],
  ['2/3"', 11.0],
  ['1"', 16.0],
  ['4/3"', 21.6],
  ['APS-C', 28.4],
  ['Full frame', 43.3],
];

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const circle = Math.max(0, num('sen-circle', 11));
  const f = system.focal;
  const size = sensorSizeMm(system.width, system.height, system.pitch);
  const sum = sensorSummary(system.width, system.height);
  const coverage = imageCircleCoverage(circle, size.diagonalMm);
  const ifov = (system.pitch / 1000) / f * 1000;
  const hFov = 2 * Math.atan(size.widthMm / 2 / f) * 180 / Math.PI;
  const vFov = 2 * Math.atan(size.heightMm / 2 / f) * 180 / Math.PI;

  document.getElementById('sen-size').textContent = fmt(size.widthMm, 2) + ' × ' + fmt(size.heightMm, 2) + ' mm';
  document.getElementById('sen-diag').textContent = fmt(size.diagonalMm, 2) + ' mm';
  document.getElementById('sen-mp').textContent = fmt(sum.megapixels, 2) + ' MP';
  document.getElementById('sen-aspect').textContent = sum.aspectLabel;
  document.getElementById('sen-coverage').textContent = (coverage * 100).toFixed(1) + ' %';
  document.getElementById('sen-ifov').textContent = fmt(ifov, 3) + ' mrad';
  document.getElementById('sen-fov').textContent = fmt(hFov, 2) + '° × ' + fmt(vFov, 2) + '°';
  document.getElementById('sen-area').textContent = fmt(size.areaMm2, 2) + ' mm²';

  document.getElementById('sen-table').innerHTML = FORMATS.map(([name, dia]) => {
    const cov = imageCircleCoverage(dia, size.diagonalMm);
    const fits = dia >= size.diagonalMm;
    return '<tr><td>' + name + '</td><td>' + dia.toFixed(1) + ' mm</td><td>' + (cov * 100).toFixed(1) + ' %</td><td>' +
      (fits ? 'covers sensor' : 'vignettes') + '</td></tr>';
  }).join('');
}

initToolSettings('sensor', ['sen-circle']);
const panel = initSystemPanel(render);
system = panel.get();
['sen-circle'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

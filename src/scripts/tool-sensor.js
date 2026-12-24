import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { sensorSizeMm, sensorSummary, imageCircleCoverage } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 2) => formatNumber(v, d);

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
  explain([
    [system.width + ' × ' + fmt(system.pitch, 2) + ' µm, ' + system.height + ' × ' + fmt(system.pitch, 2) + ' µm', fmt(size.widthMm, 3) + ' × ' + fmt(size.heightMm, 3) + ' mm'],
    ['√(' + fmt(size.widthMm, 3) + '² + ' + fmt(size.heightMm, 3) + '²)', fmt(size.diagonalMm, 3) + ' mm'],
    ['min(1, ' + fmt(circle, 2) + ' / ' + fmt(size.diagonalMm, 3) + ')', fmt(coverage * 100, 1) + ' %'],
    ['2 × atan(' + fmt(size.widthMm, 3) + ' / (2 × ' + fmt(f, 1) + '))', fmt(hFov, 2) + '° (vertical ' + fmt(vFov, 2) + '°)'],
    [fmt(system.pitch, 2) + ' µm / ' + fmt(f, 1) + ' mm', fmt(ifov, 4) + ' mrad'],
  ]);
}

initToolSettings('sensor', ['sen-circle']);
const panel = initSystemPanel(render);
system = panel.get();
['sen-circle'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

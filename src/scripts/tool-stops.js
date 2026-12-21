import { initSystemPanel } from './system-panel.js';
import { initToolSettings } from './tool-settings.js';
import { entrancePupilMm, workingFNumber, numericalAperture, paraxialNA, relativeIrradiance } from '../lib/tools.js';

const num = (id, fallback) => {
  const el = document.getElementById(id);
  const n = el && el.value.trim() !== '' ? Number(el.value) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const fmt = (v, d = 3) => (Number.isFinite(v) ? v.toFixed(d) : '∞');

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const N = Math.max(0.7, num('stops-fnumber', 2));
  const m = Math.max(0, num('stops-mag', 0));
  const ref = Math.max(0.7, num('stops-ref', 2));

  const ep = entrancePupilMm(system.focal, N);
  const nw = workingFNumber(N, m);
  const na = numericalAperture(N, m);
  const pna = paraxialNA(N, m);
  const rel = relativeIrradiance(N, ref);

  document.getElementById('stops-ep').textContent = fmt(ep, 2) + ' mm';
  document.getElementById('stops-nw').textContent = fmt(nw, 3);
  document.getElementById('stops-na').textContent = fmt(na, 4);
  document.getElementById('stops-pna').textContent = fmt(pna, 4);
  document.getElementById('stops-rel').textContent = fmt(rel, 3) + '×';
  document.getElementById('stops-ref-sub').textContent = 'vs f/' + ref;

  const series = [1.0, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
  document.getElementById('stops-table').innerHTML = series.map((f) => {
    const w = workingFNumber(f, m);
    return '<tr><td>f/' + f + '</td><td>' + fmt(entrancePupilMm(system.focal, f), 2) + '</td><td>' + fmt(w, 3) +
      '</td><td>' + fmt(numericalAperture(f, m), 4) + '</td><td>' + fmt(relativeIrradiance(f, ref), 4) + '</td></tr>';
  }).join('');
}

initToolSettings('stops', ['stops-fnumber', 'stops-mag', 'stops-ref']);
const panel = initSystemPanel(render);
system = panel.get();
['stops-fnumber', 'stops-mag', 'stops-ref'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { depthOfField, hyperfocalMm, diffractionCocUm } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 2) => formatNumber(v, d);

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const N = Math.max(0.7, num('dof-fnumber', 2));
  const focusM = Math.max(0.05, num('dof-focus', 5));
  const cocUm = Math.max(1, num('dof-coc', 30));
  const wl = system.wavelength;
  const f = system.focal;

  const dof = depthOfField(f, N, focusM, cocUm);
  const H = hyperfocalMm(f, N, cocUm / 1000) / 1000;
  const diffCoc = diffractionCocUm(wl, N);

  document.getElementById('dof-hyperfocal').textContent = fmt(H, 2) + ' m';
  document.getElementById('dof-near').textContent = fmt(dof.nearM, 2) + ' m';
  document.getElementById('dof-far').textContent = fmt(dof.farM, 2) + ' m';
  document.getElementById('dof-total').textContent = fmt(dof.totalM, 2) + ' m';
  document.getElementById('dof-diffcoc').textContent = fmt(diffCoc, 1) + ' µm';
  document.getElementById('dof-coc-note').textContent = cocUm < diffCoc
    ? 'CoC below the diffraction limit (' + fmt(diffCoc, 1) + ' µm)'
    : 'CoC above the diffraction limit (' + fmt(diffCoc, 1) + ' µm)';

  const focuses = [0.5, 1, 2, 3, 5, 10, 20, 50, H];
  const seen = new Set();
  const rows = [];
  for (const d of focuses) {
    const key = d.toFixed(3);
    if (seen.has(key)) continue;
    seen.add(key);
    const r = depthOfField(f, N, d, cocUm);
    rows.push('<tr><td>' + (d === H ? fmt(d, 2) + ' (H)' : fmt(d, 2)) + ' m</td><td>' + fmt(r.nearM, 2) +
      '</td><td>' + fmt(r.farM, 2) + '</td><td>' + fmt(r.totalM, 2) + '</td></tr>');
  }
  document.getElementById('dof-table').innerHTML = rows.join('');
  explain([
    [fmt(f, 1) + '² / (' + fmt(N, 2) + ' × ' + fmt(cocUm / 1000, 4) + ' mm) + ' + fmt(f, 1), fmt(H, 2) + ' m'],
    ['s = ' + fmt(focusM, 2) + ' m, H = ' + fmt(H, 2) + ' m', fmt(dof.nearM, 3) + ' m'],
    ['s = ' + fmt(focusM, 2) + ' m, H = ' + fmt(H, 2) + ' m', Number.isFinite(dof.farM) ? fmt(dof.farM, 3) + ' m' : '∞ (focus beyond hyperfocal)'],
    [(Number.isFinite(dof.farM) ? fmt(dof.farM, 3) : '∞') + ' − ' + fmt(dof.nearM, 3) + ' m', Number.isFinite(dof.totalM) ? fmt(dof.totalM, 3) + ' m' : '∞'],
    ['2.44 × ' + fmt(wl, 3) + ' µm × ' + fmt(N, 2), fmt(diffCoc, 1) + ' µm vs CoC ' + fmt(cocUm, 1) + ' µm'],
  ]);
}

initToolSettings('dof', ['dof-fnumber', 'dof-focus', 'dof-coc']);
const panel = initSystemPanel(render);
system = panel.get();
['dof-fnumber', 'dof-focus', 'dof-coc'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

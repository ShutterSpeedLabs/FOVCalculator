import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { airyDiameterUm, airyRadiusUm, rayleighUrad, dawesArcsec, cutoffCyclesPerMm, pixelsPerAiry, sparrowUrad } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 3) => formatNumber(v, d);

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const N = Math.max(0.7, num('diff-fnumber', 2));
  const wl = system.wavelength;
  const aperture = system.focal / N;

  const airy = airyDiameterUm(wl, N);
  const radius = airyRadiusUm(wl, N);
  const rayleigh = rayleighUrad(wl, aperture);
  const dawes = dawesArcsec(aperture, wl);
  const cutoff = cutoffCyclesPerMm(wl, N);
  const ppa = pixelsPerAiry(system.pitch, wl, N);

  document.getElementById('diff-airy').textContent = fmt(airy, 2) + ' µm';
  document.getElementById('diff-radius').textContent = fmt(radius, 2) + ' µm';
  document.getElementById('diff-rayleigh').textContent = fmt(rayleigh, 1) + ' µrad';
  document.getElementById('diff-dawes').textContent = fmt(dawes, 2) + '″';
  document.getElementById('diff-sparrow').textContent = fmt(sparrowUrad(wl, aperture), 1) + ' µrad';
  document.getElementById('diff-cutoff').textContent = fmt(cutoff, 1);
  document.getElementById('diff-ppa').textContent = fmt(ppa, 2) + ' px';

  const series = [1.0, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
  document.getElementById('diff-table').innerHTML = series.map((f) => {
    const d = airyDiameterUm(wl, f);
    return '<tr><td>f/' + f + '</td><td>' + fmt(d, 2) + '</td><td>' + fmt(d / system.pitch, 2) +
      '</td><td>' + fmt(rayleighUrad(wl, system.focal / f), 1) + '</td><td>' + fmt(sparrowUrad(wl, system.focal / f), 1) +
      '</td><td>' + fmt(dawesArcsec(system.focal / f, wl), 2) + '</td></tr>';
  }).join('');
  explain([
    [fmt(system.focal, 1) + ' mm / ' + fmt(N, 2), fmt(aperture, 2) + ' mm'],
    ['2.44 × ' + fmt(wl, 3) + ' µm × ' + fmt(N, 2), fmt(airy, 2) + ' µm'],
    ['1.22 × ' + fmt(wl, 3) + ' µm / ' + fmt(aperture, 2) + ' mm', fmt(rayleigh, 1) + ' µrad'],
    ['116″ / ' + fmt(aperture, 2) + ' × ' + fmt(wl, 3) + ' / 0.55', fmt(dawes, 2) + '″'],
    ['1 / (' + fmt(wl, 3) + ' µm × ' + fmt(N, 2) + ')', fmt(cutoff, 1) + ' cy/mm'],
    [fmt(airy, 2) + ' µm / ' + fmt(system.pitch, 2) + ' µm', fmt(ppa, 2) + ' px'],
  ]);
}

initToolSettings('diffraction', ['diff-fnumber']);
const panel = initSystemPanel(render);
system = panel.get();
['diff-fnumber'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

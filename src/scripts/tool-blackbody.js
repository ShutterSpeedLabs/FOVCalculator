import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { wienPeakUm, planckSpectralRadiance, bandRadiance, bandExitance, bandFraction, totalExitance } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 3) => formatNumber(v, d);

let system = null;

const TEMPERATURES = [77, 200, 250, 300, 350, 500, 1000, 3000, 5800];

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const T = Math.max(1, num('bb-temp', 300));
  const l1 = Math.max(0.05, num('bb-l1', 8));
  const l2 = Math.max(0.05, num('bb-l2', 12));
  const wl = system.wavelength;

  const peak = wienPeakUm(T);
  const spectral = planckSpectralRadiance(T, wl);
  const band = bandRadiance(T, l1, l2);
  const exitance = bandExitance(T, l1, l2);
  const fraction = bandFraction(T, l1, l2);
  const total = totalExitance(T);

  document.getElementById('bb-peak').textContent = Number.isFinite(peak) ? fmt(peak, 3) + ' µm' : '∞';
  document.getElementById('bb-spectral').textContent = fmt(spectral, 4);
  document.getElementById('bb-band').textContent = fmt(band, 3);
  document.getElementById('bb-exitance').textContent = fmt(exitance, 2);
  document.getElementById('bb-fraction').textContent = (fraction * 100).toFixed(2) + ' %';
  document.getElementById('bb-total').textContent = fmt(total, 1) + ' W/m²';
  document.getElementById('bb-band-label').textContent = Math.min(l1, l2) + '–' + Math.max(l1, l2) + ' µm';

  document.getElementById('bb-table').innerHTML = TEMPERATURES.map((t) => {
    return '<tr><td>' + t + ' K</td><td>' + fmt(wienPeakUm(t), 3) + '</td><td>' + fmt(planckSpectralRadiance(t, wl), 4) +
      '</td><td>' + fmt(bandRadiance(t, l1, l2), 3) + '</td><td>' + (bandFraction(t, l1, l2) * 100).toFixed(2) + ' %</td></tr>';
  }).join('');
  explain([
    ['2897.8 / ' + fmt(T, 1) + ' K', Number.isFinite(peak) ? fmt(peak, 3) + ' µm' : '∞'],
    ['T = ' + fmt(T, 1) + ' K, λ = ' + fmt(wl, 3) + ' µm', fmt(spectral, 4) + ' W/(m²·sr·µm)'],
    ['∫ from ' + fmt(Math.min(l1, l2), 2) + ' to ' + fmt(Math.max(l1, l2), 2) + ' µm (Simpson, 200 steps)', fmt(band, 3) + ' W/(m²·sr)'],
    ['π × ' + fmt(band, 3), fmt(exitance, 2) + ' W/m²'],
    ['σ × ' + fmt(T, 1) + '⁴ = ' + fmt(total, 1) + ' W/m²; ' + fmt(exitance, 2) + ' / ' + fmt(total, 1), fmt(fraction * 100, 2) + ' %'],
  ]);
}

initToolSettings('blackbody', ['bb-temp', 'bb-l1', 'bb-l2']);
const panel = initSystemPanel(render);
system = panel.get();
['bb-temp', 'bb-l1', 'bb-l2'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

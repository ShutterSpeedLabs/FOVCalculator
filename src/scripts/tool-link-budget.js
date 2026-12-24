import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { linkBudget, linkBudgetMaxRange, averagedSnr, unambiguousRangeKm, averagePowerW } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const fmt = (v, d = 2) => formatNumber(v, d);

let system = null;

const WAVEFORMS = { square: 1, gaussian: Math.sqrt(Math.PI / (4 * Math.LN2)) };
const waveform = () => WAVEFORMS[document.getElementById('lb-wave')?.value] || 1;

function readInputs(rangeKm) {
  return {
    powerW: Math.max(0, num('lb-peak-power', 500)),
    divergenceMrad: Math.max(0.001, num('lb-div', 1)),
    rangeKm,
    targetSizeM: Math.max(0.001, num('lb-target', 5)),
    reflectivity: clamp(num('lb-refl', 0.1), 0, 1),
    apertureMm: Math.max(0.1, num('lb-aperture', 50)),
    transmission: clamp(num('lb-trans', 0.8), 0, 1),
    wavelengthUm: system ? system.wavelength : 1.06,
    qe: clamp(num('lb-qe', 0.8), 0, 1),
    pulseNs: Math.max(0.001, num('lb-pulse', 20)) * waveform(),
    readNoise: Math.max(0, num('lb-read', 5)),
    darkCurrent: Math.max(0, num('lb-dark', 100)),
  };
}

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const base = readInputs(system.range);
  const r = linkBudget(base);
  const threshold = Math.max(0.1, num('lb-snr-thresh', 10));
  const maxRange = linkBudgetMaxRange(base, threshold);
  const prf = Math.max(0, num('lb-prf', 10000));
  const navg = Math.max(1, Math.round(num('lb-navg', 100)));
  const avgSnrValue = averagedSnr(r.snr, navg);
  const avgMaxRange = linkBudgetMaxRange(base, threshold / Math.sqrt(navg));
  const avgPower = averagePowerW(base.powerW, base.pulseNs / waveform(), prf, waveform());

  document.getElementById('lb-spot').textContent = fmt(r.spotM, 2) + ' m';
  document.getElementById('lb-fill').textContent = (r.fill * 100).toFixed(1) + ' %';
  document.getElementById('lb-power').textContent = fmt(r.receivedW * 1e9, 3) + ' nW';
  document.getElementById('lb-electrons').textContent = fmt(r.signalElectrons, 1) + ' e⁻';
  document.getElementById('lb-snr').textContent = Number.isFinite(r.snr) ? r.snr.toFixed(2) : '∞';
  document.getElementById('lb-snr-db').textContent = fmt(r.snrDb, 1) + ' dB';
  document.getElementById('lb-maxrange').textContent = Number.isFinite(maxRange) ? maxRange.toFixed(2) + ' km' : '∞';
  document.getElementById('lb-maxrange-sub').textContent = 'SNR ≥ ' + threshold + ' · avg ' + (Number.isFinite(avgMaxRange) ? avgMaxRange.toFixed(2) : '∞') + ' km';
  document.getElementById('lb-resolved').textContent = r.targetResolved ? 'resolved' : 'underfilled';
  document.getElementById('lb-avgsnr').textContent = Number.isFinite(avgSnrValue) ? fmt(avgSnrValue, 1) : '∞';
  document.getElementById('lb-avgsnr-sub').textContent = 'SNR · √' + navg;
  document.getElementById('lb-unamb').textContent = Number.isFinite(unambiguousRangeKm(prf)) ? fmt(unambiguousRangeKm(prf), 2) + ' km' : '∞';
  document.getElementById('lb-avgpower').textContent = fmt(avgPower, 3) + ' W';

  const ranges = [...new Set([0.5, 1, 2, 5, 10, 20, 50, Number(system.range.toFixed(2))])].sort((a, b) => a - b);
  document.getElementById('lb-table').innerHTML = ranges.map((km) => {
    const row = linkBudget({ ...base, rangeKm: km });
    return '<tr><td>' + km + ' km</td><td>' + fmt(row.spotM, 1) + '</td><td>' + (row.fill * 100).toFixed(1) + ' %</td><td>' +
      fmt(row.receivedW * 1e9, 3) + '</td><td>' + fmt(row.signalElectrons, 1) + '</td><td>' + fmt(row.snr, 2) + '</td><td>' +
      fmt(averagedSnr(row.snr, navg), 1) + '</td><td>' +
      fmt(row.snrDb, 1) + '</td></tr>';
  }).join('');
  const lbSpotArea = Math.PI * (r.spotM / 2) ** 2;
  explain([
    [fmt(base.divergenceMrad, 3) + ' mrad × ' + fmt(base.rangeKm, 2) + ' km', fmt(r.spotM, 3) + ' m'],
    ['min(1, ' + fmt(base.targetSizeM, 2) + '² / ' + fmt(lbSpotArea, 3) + ' m²)', fmt(r.fill * 100, 1) + ' %'],
    [fmt(base.powerW, 1) + ' W × ' + fmt(base.reflectivity, 2) + ' × ' + fmt(r.receiverArea * 1e4, 2) + ' cm² × ' + fmt(base.transmission, 2) + '² × ' + fmt(r.fill, 3) + ' / (π × ' + fmt(base.rangeKm * 1000, 0) + '² m²)', fmt(r.receivedW * 1e9, 4) + ' nW'],
    [fmt(r.receivedW * 1e9, 4) + ' nW × ' + fmt(base.pulseNs, 1) + ' ns / (hc/' + fmt(base.wavelengthUm, 3) + ' µm) × ' + fmt(base.qe, 2), fmt(r.signalElectrons, 1) + ' e⁻'],
    ['√(' + fmt(r.signalElectrons, 1) + ' + ' + fmt(base.darkCurrent * base.pulseNs * 1e-9, 4) + ' + ' + fmt(base.readNoise, 1) + '²) = ' + fmt(r.noiseElectrons, 2) + ' e⁻', 'SNR ' + fmt(r.snr, 2)],
    [fmt(r.snr, 2) + ' × √' + navg, fmt(avgSnrValue, 1)],
  ]);
}

const ids = ['lb-peak-power', 'lb-div', 'lb-target', 'lb-refl', 'lb-aperture', 'lb-trans', 'lb-qe', 'lb-pulse', 'lb-read', 'lb-dark', 'lb-snr-thresh', 'lb-prf', 'lb-navg', 'lb-wave'];
initToolSettings('link-budget', ids);
const panel = initSystemPanel(render);
system = panel.get();
ids.forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

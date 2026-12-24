import { initToolSettings } from './tool-settings.js';
import { inputNumber as num } from '../lib/inputs.js';
import { noiseBudget, dynamicRangeDb, dynamicRangeBits, wellFill } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 2) => formatNumber(v, d);

function render() {
  const signal = Math.max(0, num('snr-signal', 5000));
  const read = Math.max(0, num('snr-read', 5));
  const darkRate = Math.max(0, num('snr-dark', 100));
  const exposureMs = Math.max(0, num('snr-exp', 10));
  const fullWell = Math.max(1, num('snr-well', 20000));

  const darkElectrons = darkRate * (exposureMs / 1000);
  const n = noiseBudget(signal, read, darkElectrons);
  const dr = dynamicRangeDb(fullWell, read);
  const bits = dynamicRangeBits(dr);
  const fill = wellFill(signal, fullWell);

  document.getElementById('snr-value').textContent = fmt(n.snr, 2);
  document.getElementById('snr-db').textContent = fmt(n.snrDb, 1) + ' dB';
  document.getElementById('snr-noise').textContent = fmt(n.total, 2) + ' e⁻';
  document.getElementById('snr-dr').textContent = fmt(dr, 1) + ' dB';
  document.getElementById('snr-bits').textContent = fmt(bits, 2) + ' bit';
  document.getElementById('snr-fill').textContent = (fill * 100).toFixed(2) + ' %';

  const rows = [
    ['Shot noise √S', fmt(n.shot, 2) + ' e⁻'],
    ['Dark noise √(I_d·t)', fmt(n.dark, 2) + ' e⁻ (' + fmt(darkElectrons, 1) + ' e⁻ dark signal)'],
    ['Read noise', fmt(n.read, 2) + ' e⁻'],
    ['Total noise', fmt(n.total, 2) + ' e⁻'],
    ['SNR', fmt(n.snr, 3) + ' (' + fmt(n.snrDb, 1) + ' dB)'],
    ['Dynamic range', fmt(dr, 1) + ' dB = ' + fmt(bits, 2) + ' bit ≈ ' + fmt(bits, 1) + ' stops'],
    ['Well fill at signal', (fill * 100).toFixed(2) + ' %'],
    ['Quantum-limited?', n.read + n.dark < n.shot ? 'yes (shot dominated)' : 'no (read/dark dominated)'],
  ];
  document.getElementById('snr-table').innerHTML = rows.map(([k, v]) => '<tr><td>' + k + '</td><td>' + v + '</td></tr>').join('');

  const sweep = [10, 50, 100, 500, 1000, 5000, 10000, 20000];
  document.getElementById('snr-sweep').innerHTML = sweep.map((s) => {
    const b = noiseBudget(s, read, darkElectrons);
    return '<tr><td>' + s + ' e⁻</td><td>' + fmt(b.shot, 1) + '</td><td>' + fmt(b.read, 1) +
      '</td><td>' + fmt(b.total, 1) + '</td><td>' + fmt(b.snr, 2) + '</td><td>' + fmt(b.snrDb, 1) + '</td></tr>';
  }).join('');
  explain([
    ['√' + fmt(signal, 0), fmt(n.shot, 2) + ' e⁻'],
    ['√(' + fmt(darkRate, 1) + ' e⁻/s × ' + fmt(exposureMs / 1000, 4) + ' s)', fmt(n.dark, 2) + ' e⁻'],
    ['√(' + fmt(n.shot, 2) + '² + ' + fmt(n.dark, 2) + '² + ' + fmt(read, 2) + '²)', fmt(n.total, 2) + ' e⁻'],
    [fmt(signal, 0) + ' / ' + fmt(n.total, 2), fmt(n.snr, 2) + ' (' + fmt(n.snrDb, 1) + ' dB)'],
    ['20 × log₁₀(' + fmt(fullWell, 0) + ' / ' + fmt(read, 2) + ')', fmt(dr, 1) + ' dB = ' + fmt(bits, 2) + ' bit'],
  ]);
}

initToolSettings('exposure', ['snr-signal', 'snr-read', 'snr-dark', 'snr-exp', 'snr-well']);
render();
['snr-signal', 'snr-read', 'snr-dark', 'snr-exp', 'snr-well'].forEach((id) => document.getElementById(id)?.addEventListener('input', render));

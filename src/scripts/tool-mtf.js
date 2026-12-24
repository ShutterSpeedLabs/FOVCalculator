import { initSystemPanel } from './system-panel.js';
import { initToolSettings } from './tool-settings.js';
import { opticsFor } from '../lib/math.js';
import { diffractionCutoff, mtfBudget, mtfCrossing, mtfCurve, angleToImageFrequency } from '../lib/tools.js';
import { inputNumber as num } from '../lib/inputs.js';
import { explain } from './explain.js';
import { formatNumber as fmt } from '../lib/format.js';

let system = null;

function config() {
  const o = opticsFor([system.width, system.height], system.pitch, [system.focal])[0];
  return {
    focalMm: system.focal,
    fNumber: Math.max(0.7, num('mtf-fnumber', 2)),
    wavelengthUm: system.wavelength,
    ifovMrad: o.ifovMrad,
    fillFactor: Math.min(1, Math.max(0.05, num('mtf-fill', 1))),
    blurMrad: Math.max(0, num('mtf-blur', 0)),
    pitchUm: system.pitch,
  };
}

function plotMtf(c, cutoff) {
  const el = document.getElementById('mtf-plot');
  const W = 560, H = 240, L = 46, R = 12, T = 12, B = 34;
  const x = (nu) => L + (nu / cutoff) * (W - L - R);
  const y = (m) => T + (1 - m) * (H - T - B);
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const nu = (cutoff * i) / 4;
    g += '<line x1="' + x(nu) + '" y1="' + T + '" x2="' + x(nu) + '" y2="' + (H - B) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<text x="' + x(nu) + '" y="' + (H - B + 15) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + nu.toFixed(2) + '</text>';
  }
  for (let i = 0; i <= 4; i++) {
    const m = i / 4;
    g += '<line x1="' + L + '" y1="' + y(m) + '" x2="' + (W - R) + '" y2="' + y(m) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<text x="' + (L - 6) + '" y="' + (y(m) + 3) + '" fill="var(--muted)" font-size="9.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + m.toFixed(2) + '</text>';
  }
  const series = [
    ['diffraction', 'var(--accent-2)'],
    ['detector', '#a78bfa'],
    ['motion', '#f5b544'],
    ['total', 'var(--accent)'],
  ];
  const curve = mtfCurve(c, 64);
  for (const [key, color] of series) {
    const points = curve.map((p) => x(p.nu).toFixed(1) + ',' + y(p[key]).toFixed(1)).join(' ');
    g += '<polyline fill="none" stroke="' + color + '" stroke-width="' + (key === 'total' ? 2.2 : 1.3) + '" stroke-linejoin="round" points="' + points + '"/>';
  }
  const nyq = 1 / (2 * c.ifovMrad);
  if (nyq <= cutoff) {
    g += '<line x1="' + x(nyq) + '" y1="' + T + '" x2="' + x(nyq) + '" y2="' + (H - B) + '" stroke="var(--text-soft)" stroke-width="1" stroke-dasharray="4 3"/>';
    g += '<text x="' + (x(nyq) + 4) + '" y="' + (T + 10) + '" fill="var(--text-soft)" font-size="9" font-family="JetBrains Mono, monospace">Nyquist</text>';
  }
  g += '<text x="' + (W / 2) + '" y="' + (H - 4) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">spatial frequency ν (cycles/mrad)</text>';
  el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="MTF curves: diffraction, detector, motion and total">' + g + '</svg>';
  document.getElementById('mtf-legend').innerHTML =
    '<span><i style="background:var(--accent)"></i>Total</span>' +
    '<span><i style="background:var(--accent-2)"></i>Diffraction</span>' +
    '<span><i style="background:#a78bfa"></i>Detector</span>' +
    '<span><i style="background:#f5b544"></i>Motion</span>';
}

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const c = config();
  const cutoff = diffractionCutoff(c.focalMm, c.fNumber, c.wavelengthUm);
  const nyq = 1 / (2 * c.ifovMrad);
  const atNyq = mtfBudget(c, nyq);
  const nu50 = mtfCrossing(c, 0.5);
  const airyPx = (2.44 * c.wavelengthUm * c.fNumber) / c.pitchUm;

  document.getElementById('mtf-cutoff').textContent = cutoff.toFixed(3);
  document.getElementById('mtf-nyquist').textContent = atNyq.total.toFixed(3);
  document.getElementById('mtf-nyquist-sub').textContent = 'ν = ' + nyq.toFixed(3) + ' cy/mrad';
  document.getElementById('mtf50').textContent = nu50 > 0 ? nu50.toFixed(3) : '—';
  document.getElementById('mtf50-sub').textContent = nu50 > 0
    ? 'cy/mrad · ' + angleToImageFrequency(nu50, c.focalMm).toFixed(1) + ' lp/mm'
    : 'cy/mrad';
  document.getElementById('mtf-airy').textContent = airyPx.toFixed(2);
  document.getElementById('mtf-airy-sub').textContent = '2.44·λ·f/# / pitch';

  plotMtf(c, cutoff);

  const rows = [
    ['Nyquist (1/2·IFOV)', nyq],
    ['MTF50 (total = 0.5)', nu50],
    ['Diffraction cut-off (D/λ)', cutoff],
  ];
  document.getElementById('mtf-table').innerHTML = rows.map(([name, nu]) => {
    const b = mtfBudget(c, Math.min(nu, cutoff));
    return '<tr><td>' + name + '</td><td>' + nu.toFixed(3) + '</td><td>' + angleToImageFrequency(nu, c.focalMm).toFixed(1) + '</td><td>' + b.total.toFixed(3) + '</td><td>' + b.diffraction.toFixed(3) + '</td><td>' + b.detector.toFixed(3) + '</td><td>' + b.motion.toFixed(3) + '</td></tr>';
  }).join('');
  const mtfMotion = mtfBudget(c, nyq).motion;
  explain([
    [fmt(c.pitchUm, 2) + ' µm / ' + fmt(c.focalMm, 1) + ' mm', fmt(c.ifovMrad, 4) + ' mrad'],
    ['1 / (2 × ' + fmt(c.ifovMrad, 4) + ' mrad)', fmt(nyq, 3) + ' cy/mrad'],
    [fmt(c.focalMm, 1) + ' mm / (' + fmt(c.fNumber, 2) + ' × ' + fmt(c.wavelengthUm, 2) + ' µm)', fmt(cutoff, 3) + ' cy/mrad'],
    ['v = ' + fmt(nyq, 3) + ' / ' + fmt(cutoff, 3) + ' = ' + fmt(Math.min(1, nyq / cutoff), 3), fmt(atNyq.diffraction, 3)],
    ['sinc(π × ' + fmt(nyq, 3) + ' × ' + fmt(c.ifovMrad, 4) + ' × ' + fmt(c.fillFactor, 2) + ')', fmt(atNyq.detector, 3)],
    [fmt(atNyq.diffraction, 3) + ' × ' + fmt(atNyq.detector, 3) + ' × ' + fmt(mtfMotion, 3), fmt(atNyq.total, 3)],
    ['2.44 × ' + fmt(c.wavelengthUm, 2) + ' µm × ' + fmt(c.fNumber, 2) + ' / ' + fmt(c.pitchUm, 2) + ' µm', fmt(airyPx, 2) + ' px'],
  ]);
}

initToolSettings('mtf', ['mtf-fnumber', 'mtf-fill', 'mtf-blur']);
const panel = initSystemPanel(render);
system = panel.get();
['mtf-fnumber', 'mtf-fill', 'mtf-blur'].forEach((id) => {
  document.getElementById(id)?.addEventListener('input', () => render());
});

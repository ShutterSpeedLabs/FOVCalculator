import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { extinctionFromVisibility, transmission, rangeForTransmission, attenuationDb } from '../lib/tools.js';
import { explain } from './explain.js';
import { formatNumber as fmt } from '../lib/format.js';


let system = null;

function visibilityClass(visKm) {
  if (visKm >= 20) return 'clear';
  if (visKm >= 10) return 'light haze';
  if (visKm >= 4) return 'haze';
  if (visKm >= 1) return 'fog';
  return 'dense fog';
}

function plotTau(sigma, rangeKm, targetTau) {
  const el = document.getElementById('atm-plot');
  const W = 560, H = 220, L = 44, R = 12, T = 12, B = 32;
  const maxR = Math.max(10, Math.ceil(rangeKm * 1.5), Math.ceil(rangeForTransmission(sigma, targetTau) * 1.2));
  const x = (r) => L + (r / maxR) * (W - L - R);
  const y = (t) => T + (1 - t) * (H - T - B);
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const r = (maxR * i) / 4;
    g += '<line x1="' + x(r) + '" y1="' + T + '" x2="' + x(r) + '" y2="' + (H - B) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<text x="' + x(r) + '" y="' + (H - B + 15) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + r.toFixed(r < 10 ? 1 : 0) + '</text>';
  }
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    g += '<line x1="' + L + '" y1="' + y(t) + '" x2="' + (W - R) + '" y2="' + y(t) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<text x="' + (L - 6) + '" y="' + (y(t) + 3) + '" fill="var(--muted)" font-size="9.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + t.toFixed(2) + '</text>';
  }
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const r = (maxR * i) / 80;
    pts.push(x(r).toFixed(1) + ',' + y(transmission(sigma, r)).toFixed(1));
  }
  g += '<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="' + pts.join(' ') + '"/>';
  g += '<line x1="' + x(rangeKm) + '" y1="' + T + '" x2="' + x(rangeKm) + '" y2="' + (H - B) + '" stroke="var(--accent-2)" stroke-dasharray="4 3"/>';
  g += '<text x="' + (x(rangeKm) + 4) + '" y="' + (T + 10) + '" fill="var(--accent-2)" font-size="9" font-family="JetBrains Mono, monospace">R = ' + rangeKm + ' km</text>';
  g += '<text x="' + (W / 2) + '" y="' + (H - 4) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">range (km)</text>';
  el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Atmospheric transmission versus range">' + g + '</svg>';
}

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const vis = Math.max(0.05, num('atm-vis', 23));
  const targetTau = Math.min(0.999, Math.max(0.001, num('atm-target-tau', 0.5)));
  const sigma = extinctionFromVisibility(vis);
  const tau = transmission(sigma, system.range);
  const db = attenuationDb(tau);

  document.getElementById('atm-sigma').textContent = sigma.toFixed(4);
  document.getElementById('atm-tau').textContent = tau.toFixed(4);
  document.getElementById('atm-db').textContent = isFinite(db) ? db.toFixed(2) : '∞';
  document.getElementById('atm-target-range').textContent = (() => {
    const r = rangeForTransmission(sigma, targetTau);
    return isFinite(r) ? r.toFixed(2) + ' km' : '∞';
  })();
  document.getElementById('atm-class').textContent = visibilityClass(vis);

  const ranges = [0.5, 1, 2, 5, 10, 20, 50];
  document.getElementById('atm-table').innerHTML = ranges.map((r) => {
    const t = transmission(sigma, r);
    return '<tr><td>' + r + ' km</td><td>' + t.toFixed(4) + '</td><td>' + (t * 100).toFixed(1) + ' %</td><td>' + attenuationDb(t).toFixed(2) + '</td></tr>';
  }).join('');

  plotTau(sigma, system.range, targetTau);
  const atmTarget = rangeForTransmission(sigma, targetTau);
  explain([
    ['3.912 / ' + fmt(vis, 2) + ' km', fmt(sigma, 4) + ' km⁻¹'],
    ['e^(−' + fmt(sigma, 4) + ' × ' + fmt(system.range, 2) + ')', fmt(tau, 4)],
    ['−10 × log₁₀(' + fmt(tau, 4) + ')', isFinite(db) ? fmt(db, 2) + ' dB' : '∞'],
    ['−ln(' + fmt(targetTau, 3) + ') / ' + fmt(sigma, 4), isFinite(atmTarget) ? fmt(atmTarget, 2) + ' km' : '∞'],
  ]);
}

initToolSettings('atmosphere', ['atm-vis', 'atm-target-tau']);
const panel = initSystemPanel(render);
system = panel.get();
['atm-vis', 'atm-target-tau'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

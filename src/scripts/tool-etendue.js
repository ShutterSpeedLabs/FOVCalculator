import { initSystemPanel } from './system-panel.js';
import { initToolSettings } from './tool-settings.js';
import { coneSolidAngle, etendue, etendueCoupling, lagrangeInvariant, sensorSizeMm } from '../lib/tools.js';

const num = (id, fallback) => {
  const el = document.getElementById(id);
  const n = el && el.value.trim() !== '' ? Number(el.value) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const fmt = (v, d = 3) => {
  if (!Number.isFinite(v)) return '∞';
  if (v !== 0 && (Math.abs(v) >= 10000 || Math.abs(v) < 0.01)) return v.toExponential(2);
  return v.toFixed(d);
};

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const srcArea = Math.max(0, num('et-src-area', 100));
  const srcAngleMrad = Math.max(0, num('et-src-angle', 50));
  const rxArea = Math.max(0, num('et-rx-area', 50));
  const rxAngleMrad = Math.max(0, num('et-rx-angle', 100));

  const srcU = srcAngleMrad / 1000;
  const rxU = rxAngleMrad / 1000;
  const srcE = etendue(srcArea, srcU);
  const rxE = etendue(rxArea, rxU);
  const coupling = etendueCoupling(srcE, rxE);
  const maxSrcArea = coneSolidAngle(srcU) > 0 ? rxE / coneSolidAngle(srcU) : Infinity;
  const invariant = lagrangeInvariant(1, Math.sqrt(srcArea / Math.PI), srcU);

  document.getElementById('et-src').textContent = fmt(srcE, 4);
  document.getElementById('et-rx').textContent = fmt(rxE, 4);
  document.getElementById('et-coupling').textContent = (coupling * 100).toFixed(1) + ' %';
  document.getElementById('et-maxarea').textContent = fmt(maxSrcArea, 2);
  document.getElementById('et-invariant').textContent = fmt(invariant, 4);

  const sensor = sensorSizeMm(system.width, system.height, system.pitch);
  const angles = [10, 25, 50, 100, 200, 400];
  document.getElementById('et-table').innerHTML = angles.map((a) => {
    const sU = a / 1000;
    const sE = etendue(srcArea, sU);
    return '<tr><td>' + a + ' mrad</td><td>' + fmt(coneSolidAngle(sU), 5) + '</td><td>' + fmt(sE, 4) +
      '</td><td>' + (etendueCoupling(sE, rxE) * 100).toFixed(1) + ' %</td><td>' + fmt(rxE / Math.max(coneSolidAngle(sU), 1e-12), 2) + '</td></tr>';
  }).join('');
  document.getElementById('et-sensor').textContent = fmt(sensor.areaMm2, 3) + ' mm²';
}

initToolSettings('etendue', ['et-src-area', 'et-src-angle', 'et-rx-area', 'et-rx-angle']);
const panel = initSystemPanel(render);
system = panel.get();
['et-src-area', 'et-src-angle', 'et-rx-area', 'et-rx-angle'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

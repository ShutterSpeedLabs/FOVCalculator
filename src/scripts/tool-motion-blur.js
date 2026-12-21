import { initSystemPanel } from './system-panel.js';
import { initToolSettings } from './tool-settings.js';
import { opticsFor } from '../lib/math.js';
import { motionBlur } from '../lib/tools.js';

const num = (id, fallback) => {
  const el = document.getElementById(id);
  const n = el && el.value.trim() !== '' ? Number(el.value) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '∞');

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const o = opticsFor([system.width, system.height], system.pitch, [system.focal])[0];
  const rate = Math.max(0, num('mb-rate', 10));
  const exposure = Math.max(0.001, num('mb-exposure', 10));
  const jitterUrad = Math.max(0, num('mb-jitter', 0));

  const m = motionBlur({ rateDegPerSec: rate, exposureMs: exposure, ifovMrad: o.ifovMrad });
  const jitterMrad = jitterUrad / 1000;
  const totalMrad = m.angleMrad + jitterMrad;
  const totalPx = o.ifovMrad > 0 ? totalMrad / o.ifovMrad : Infinity;

  document.getElementById('mb-angle').textContent = fmt(m.angleMrad, 3) + ' mrad';
  document.getElementById('mb-px').textContent = fmt(m.pixels, 2) + ' px';
  document.getElementById('mb-maxexp').textContent = Number.isFinite(m.maxExposureMs) ? fmt(m.maxExposureMs, 2) + ' ms' : '∞';
  document.getElementById('mb-mtf').textContent = fmt(m.motionMtfAtNyquist, 3);
  document.getElementById('mb-total').textContent = fmt(totalPx, 2) + ' px';

  document.getElementById('mb-table').innerHTML = [1, 2, 5, 10, 20, 50, 100].map((ms) => {
    const r = motionBlur({ rateDegPerSec: rate, exposureMs: ms, ifovMrad: o.ifovMrad });
    return '<tr><td>' + ms + ' ms</td><td>' + fmt(r.angleMrad, 3) + '</td><td>' + fmt(r.pixels, 2) + '</td><td>' + fmt(r.motionMtfAtNyquist, 3) + '</td></tr>';
  }).join('');
}

initToolSettings('motion-blur', ['mb-rate', 'mb-exposure', 'mb-jitter']);
const panel = initSystemPanel(render);
system = panel.get();
['mb-rate', 'mb-exposure', 'mb-jitter'].forEach((id) => {
  document.getElementById(id)?.addEventListener('input', () => render());
});

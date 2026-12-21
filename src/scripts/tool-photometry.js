import { initSystemPanel } from './system-panel.js';
import { initToolSettings } from './tool-settings.js';
import { photopicV, luminousEfficacy, luxToIrradiance, wattToLumens, radianceToLuminance, irradianceToLux } from '../lib/tools.js';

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
  const lambda = Math.max(300, num('ph-wl', 550));
  const lux = Math.max(0, num('ph-lux', 1000));
  const watts = Math.max(0, num('ph-watt', 1));
  const radiance = Math.max(0, num('ph-rad', 1));

  const v = photopicV(lambda);
  const k = luminousEfficacy(lambda);
  const irradiance = luxToIrradiance(lux, lambda);
  const lumens = wattToLumens(watts, lambda);
  const luminance = radianceToLuminance(radiance, lambda);

  document.getElementById('ph-v').textContent = fmt(v, 3);
  document.getElementById('ph-k').textContent = fmt(k, 1) + ' lm/W';
  document.getElementById('ph-lux-irr').textContent = Number.isFinite(irradiance) ? fmt(irradiance, 4) + ' W/m²' : '∞';
  document.getElementById('ph-watts-lm').textContent = fmt(lumens, 1) + ' lm';
  document.getElementById('ph-lum').textContent = fmt(luminance, 1) + ' cd/m²';
  document.getElementById('ph-irr-lux').textContent = Number.isFinite(irradiance) ? fmt(irradianceToLux(irradiance, lambda), 1) + ' lx' : '∞';
  if (system) document.getElementById('ph-sys-wl').textContent = system.wavelength + ' µm (' + Math.round(system.wavelength * 1000) + ' nm)';

  const lambdas = [450, 480, 500, 520, 550, 580, 600, 620, 650, 680, 700];
  document.getElementById('ph-table').innerHTML = lambdas.map((l) => {
    const vv = photopicV(l);
    const kk = luminousEfficacy(l);
    return '<tr><td>' + l + ' nm</td><td>' + fmt(vv, 3) + '</td><td>' + fmt(kk, 1) + '</td><td>' +
      (kk > 0 ? fmt(1000 / kk, 4) : '∞') + '</td><td>' + fmt(1 * kk, 1) + '</td></tr>';
  }).join('');
}

initToolSettings('photometry', ['ph-wl', 'ph-lux', 'ph-watt', 'ph-rad']);
const panel = initSystemPanel(render);
system = panel.get();
['ph-wl', 'ph-lux', 'ph-watt', 'ph-rad'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

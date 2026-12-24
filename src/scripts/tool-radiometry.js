import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { radiometricChain, wellFill, saturationExposureMs } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 3) => formatNumber(v, d);

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const radiance = Math.max(0, num('rad-L', 1));
  const fNumber = Math.max(0.7, num('rad-fnumber', 2));
  const m = Math.max(0, num('rad-mag', 0));
  const tau = Math.min(1, Math.max(0, num('rad-tau', 0.8)));
  const qe = Math.min(1, Math.max(0, num('rad-qe', 0.8)));
  const exposureMs = Math.max(0, num('rad-exp', 10));
  const fullWell = Math.max(1, num('rad-well', 10000));

  const chain = radiometricChain({
    radiance, fNumber, m, transmission: tau,
    pitchUm: system.pitch, exposureMs, qe, wavelengthUm: system.wavelength,
  });
  const fill = wellFill(chain.electrons, fullWell);
  const ePerMs = exposureMs > 0 ? chain.electrons / exposureMs : 0;
  const satMs = saturationExposureMs(fullWell, ePerMs);

  document.getElementById('rad-irr').textContent = fmt(chain.irradiance * 1000, 4) + ' mW/m²';
  document.getElementById('rad-photons').textContent = fmt(chain.photons, 1);
  document.getElementById('rad-electrons').textContent = fmt(chain.electrons, 1) + ' e⁻';
  document.getElementById('rad-fill').textContent = (fill * 100).toFixed(2) + ' %';
  document.getElementById('rad-sat').textContent = Number.isFinite(satMs) ? fmt(satMs, 2) + ' ms' : '∞';
  document.getElementById('rad-e-photon').textContent = fmt(chain.photonEnergy, 3) + ' J';

  const rows = [
    ['Scene radiance L', fmt(radiance, 4) + ' W/m²·sr'],
    ['Working f/#', fmt(fNumber * (1 + m), 3)],
    ['Optics transmission τ', fmt(tau, 3)],
    ['Image irradiance E', fmt(chain.irradiance, 4) + ' W/m²'],
    ['Photon energy', fmt(chain.photonEnergy, 3) + ' J'],
    ['Photon flux', fmt(chain.photonFlux, 3) + ' ph/s·m²'],
    ['Pixel area', fmt(chain.pixelArea * 1e12, 2) + ' µm²'],
    ['Photons per pixel', fmt(chain.photons, 1)],
    ['Quantum efficiency', fmt(qe, 3)],
    ['Signal electrons', fmt(chain.electrons, 1) + ' e⁻'],
    ['Well fill', (fill * 100).toFixed(2) + ' %'],
    ['Saturation exposure', Number.isFinite(satMs) ? fmt(satMs, 2) + ' ms' : '∞'],
  ];
  document.getElementById('rad-table').innerHTML = rows.map(([k, v]) => '<tr><td>' + k + '</td><td>' + v + '</td></tr>').join('');
  explain([
    ['π × ' + fmt(radiance, 4) + ' × ' + fmt(tau, 2) + ' / (4 × ' + fmt(fNumber * (1 + m), 3) + '²)', fmt(chain.irradiance, 5) + ' W/m²'],
    ['6.626×10⁻³⁴ × 2.998×10⁸ / ' + fmt(system.wavelength, 3) + ' µm', fmt(chain.photonEnergy, 3) + ' J'],
    [fmt(chain.photonFlux, 3) + ' ph/(s·m²) × ' + fmt(chain.pixelArea * 1e12, 2) + ' µm² × ' + fmt(exposureMs, 2) + ' ms', fmt(chain.photons, 1) + ' photons'],
    [fmt(qe, 2) + ' × ' + fmt(chain.photons, 1), fmt(chain.electrons, 1) + ' e⁻'],
    [fmt(chain.electrons, 1) + ' / ' + fmt(fullWell, 0), fmt(fill * 100, 2) + ' %'],
  ]);
}

initToolSettings('radiometry', ['rad-L', 'rad-fnumber', 'rad-mag', 'rad-tau', 'rad-qe', 'rad-exp', 'rad-well']);
const panel = initSystemPanel(render);
system = panel.get();
['rad-L', 'rad-fnumber', 'rad-mag', 'rad-tau', 'rad-qe', 'rad-exp', 'rad-well'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => render()));

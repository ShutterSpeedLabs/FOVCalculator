/* Physics reference values (cases X-…). Independent hand calculations that prove
   the formulas — and therefore the golden outputs — are right.
   Run:  node --test qa/physics      (part of `npm run qa`) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../cases.mjs';
import { opticsFor, compute, TARGETS, mrtdCurvesFromNetd, stanagRange, makeMrtdAverage, mrtdAverageBisection } from '../../src/lib/math.js';
import * as T from '../../src/lib/tools.js';
import * as T3 from '../../src/lib/tools3.js';
import * as IND from '../../src/lib/industrial.js';
import { formatNumber } from '../../src/lib/format.js';
import { checkAnswer } from '../../src/lib/teach.js';

const close = (a, b, rel = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel + 1e-15, `${msg} ${a} ≉ ${b}`);
const done = new Set();
const X = (id, title, fn) => { done.add(id); test(`${id} ${title}`, fn); };

X('X-01', 'FOV, IFOV and mm/px geometry', () => {
  // 640 px × 12 µm = 7.68 mm sensor width; f = 35 mm → HFOV = 2·atan(3.84/35) = 12.522°
  const [o] = opticsFor([640, 480], 12, [35]);
  close(o.hFov, 2 * Math.atan(3.84 / 35) * 180 / Math.PI);
  close(o.hFov, 12.5222, 1e-4, 'HFOV');
  close(o.ifovMrad, 12e-3 / 35 * 1000, 1e-12, 'IFOV');
  close(o.cyPerMrad, 1 / (2 * 0.342857), 1e-5, 'Nyquist');
  // FOV at 500 mm working distance: 7.68 · 500 / 35 = 109.71 mm; mm/px = 0.17143
  const r = IND.fovSolver({ width: 640, height: 480, pitchUm: 12, focalMm: 35, workingDistanceMm: 500, targetWidthMm: 100 });
  close(r.fovW, 109.7143, 1e-5);
  close(r.mmPerPx, 0.171429, 1e-5);
  close(r.focalForTarget, 38.4, 1e-9, 'focal to fill 100 mm');
});

X('X-02', 'Diffraction: Airy disk and image-plane cut-off', () => {
  close(T.airyDiameterUm(10, 2), 48.8, 1e-12, 'Airy 2.44λN');
  close(T.airyDiameterUm(0.55, 4), 5.368, 1e-12);
  close(T.cutoffCyclesPerMm(10, 2), 50, 1e-12, '1/(λN)');
  close(T.cutoffCyclesPerMm(0.55, 4), 454.545, 1e-5);
  close(T.rayleighUrad(10, 17.5), 1.22 * 10e-6 / 17.5e-3 * 1e6, 1e-9, 'Rayleigh');
});

X('X-03', 'Thin lens and depth of field', () => {
  // f = 50 mm, s = 1000 mm → s′ = 52.632 mm, m = 0.052632
  close(T.imageDistance(50, 1000), 50000 / 950, 1e-12);
  close(T.magnification(50, 1000), 50 / 950, 1e-12);
  // Hyperfocal H = f²/(N·c) + f = 2500/(2·0.03) + 50 = 41716.7 mm
  close(T.hyperfocalMm(50, 2, 0.03), 41716.667, 1e-6);
  const dof = T.depthOfField(50, 2, 10, 30);
  assert.ok(dof.nearM < 10 && dof.farM > 10, 'focus lies inside the DoF');
});

X('X-04', 'Planck and band radiance', () => {
  close(T.wienPeakUm(300), 9.659, 1e-3, 'Wien 2897.8/T');
  close(T.totalExitance(300), 5.670374419e-8 * 300 ** 4, 1e-12, 'σT⁴');
  // In-band fractions add up: 0–100 µm captures essentially all of σT⁴
  assert.ok(T.bandFraction(300, 0.5, 100, 4000) > 0.99);
  close(T3.radianceContrast(300, 8, 12), 6.4e-5, 0.1, 'LWIR ∂L/∂T');
  close(T3.radianceContrast(300, 3, 5), 7e-6, 0.1, 'MWIR ∂L/∂T');
});

X('X-05', 'SNR and dynamic range', () => {
  // S = 10000 e⁻, read 10 e⁻, dark 100 e⁻ → σ = √(10000 + 100 + 100) = 100.995, SNR = 99.01
  const n = T.noiseBudget(10000, 10, 100);
  close(n.total, Math.sqrt(10200), 1e-12);
  close(n.snr, 10000 / Math.sqrt(10200), 1e-12);
  close(T.dynamicRangeDb(20000, 5), 20 * Math.log10(4000), 1e-12, 'DR');
  close(T.dynamicRangeBits(T.dynamicRangeDb(20000, 5)), Math.log2(4000), 1e-9, 'DR bits');
});

X('X-06', 'Atmosphere (Koschmieder)', () => {
  close(T.extinctionFromVisibility(23), 3.912 / 23, 1e-12);
  close(T.transmission(0.2, 5), Math.exp(-1), 1e-12);
  close(T.rangeForTransmission(0.2, Math.exp(-1)), 5, 1e-12);
});

X('X-07', 'STANAG range intersection', () => {
  const c = mrtdCurvesFromNetd(0.05, 12, 35);
  const fn = makeMrtdAverage(c.h, c.v);
  for (let k = -2; k <= 1.5; k += 0.25) close(fn(10 ** k), mrtdAverageBisection(10 ** k, c.h, c.v), 1e-9, 'fast vs bisection');
  const R = stanagRange(2.3, 6, 0.2, 2, c.h, c.v);
  close(2 * Math.exp(-0.2 * R), fn(6 * R / 2.3), 1e-3, 'ΔT₀e^(−σR) = MRTDav(nR/H)');
  const res = compute({ width: 640, height: 480, pitch: 12, focalLengths: [35], targets: [{ key: 'Stanag', ...TARGETS.Stanag }], mode: 'stanag', probability: '50', taskSet: 'dri', mrtdMethod: 'calculated', netd: 0.05, mrtdH: [], mrtdV: [], sigma: 0.2, dt0: 2, bg: 288 });
  assert.ok(res.stanagReport.detection > res.stanagReport.recognition && res.stanagReport.recognition > res.stanagReport.identification);
});

X('X-08', 'MTF components', () => {
  // Diffraction MTF at v = 0.5: (2/π)(acos 0.5 − 0.5·√0.75) = 0.39100
  close(T.diffractionMtf(0.5, 1), (2 / Math.PI) * (Math.acos(0.5) - 0.5 * Math.sqrt(0.75)), 1e-12);
  close(T.diffractionMtf(0.5, 1), 0.391002, 1e-5);
  // Detector sinc at Nyquist (ν·IFOV = 0.5): sin(π/2)/(π/2) = 2/π
  close(T.detectorMtf(0.5, 1), 2 / Math.PI, 1e-12);
});

X('X-09', 'GIQE 4/5, NETD, athermalization', () => {
  const g4 = 10.251 - 3.32 * Math.log10(0.3 / 0.0254) + 1.559 * Math.log10(0.95) - 0.656 - 0.344 * 10 / 50;
  close(T3.giqe4({ gsdM: 0.3, rer: 0.95, overshootH: 1, noiseGainG: 10, snr: 50 }), g4, 1e-12, 'GIQE 4');
  close(T3.giqe5({ gsdM: 0.15, rer: 0.95, snr: 50 }) - T3.giqe5({ gsdM: 0.3, rer: 0.95, snr: 50 }), 1, 0.01, 'GIQE 5: halving GSD adds one NIIRS');
  const nd = T3.netdFromDetector({ dStar: 1e11, pitchUm: 15, fNumber: 4, tIntMs: 5, transmission: 0.8, l1Um: 3, l2Um: 5 });
  close(nd.netdK, (4 * 16 * 10) / (Math.PI * 0.8 * 15e-4 * 1e11 * nd.dLdT), 1e-12, 'NETD');
  const ge = T3.LENS_MATERIALS.ge;
  close(T3.athermalization({ focalMm: 112.5, deltaTK: 40, n: ge.n, dndt: ge.dndt, alphaLens: ge.alpha, alphaHousing: 0, fNumber: 1.5, wavelengthUm: 10 }).focalShiftMm, -0.567, 0.005, 'Ge focus shift');
});

X('X-10', 'TTP probability function', () => {
  assert.equal(T3.ttpf(13, 13), 0.5);
  close(T3.ttpf(26, 13), 2 ** 1.99 / (1 + 2 ** 1.99), 1e-12, 'E = 1.51 + 0.24·2');
  assert.equal(T3.ttpf(1e6, 2), 1, 'no overflow');
});

X('X-11', 'Machine-vision formulas', () => {
  const g = IND.gaugeRR({ repeatabilityMm: 0.005, reproducibilityMm: 0.003, toleranceMm: 0.05, partVariationMm: 0.02 });
  close(g.pctTolerance, 6 * Math.hypot(0.005, 0.003) / 0.05 * 100, 1e-12, 'AIAG 6σ');
  assert.equal(g.verdict, 'fail');
  close(IND.usaf1951({ group: 2, element: 3 }).lpmm, 5.04, 0.001, 'USAF G2E3');
  const roi = IND.inspectionRoi({ manualSeconds: 60, autoSeconds: 10, hourlyCost: 50, setupHours: 4, systemCost: 5000, partsPerYear: 10000 });
  close(roi.paybackMonths, 12 * 5200 / (50 / 3600 * 50 * 10000), 1e-9, 'payback months');
  close(IND.lineScan({ conveyorMmS: 100, objectPxUm: 50, widthPx: 2048, bitDepth: 8 }).lineRateHz, 2000, 1e-12, 'line rate');
});

X('X-12', 'Number formatting and answer checking', () => {
  assert.equal(formatNumber(0.005831, 4), '0.00583');
  assert.equal(formatNumber(120000, 0), '120,000');
  assert.equal(formatNumber(5.83e-7), '5.83×10⁻⁷');
  assert.equal(checkAnswer('109.5', '109.7 mm', 2).correct, true);
  assert.equal(checkAnswer('105', '109.7 mm', 2).correct, false);
  assert.equal(checkAnswer('inf', '∞ m', 2).correct, true);
});

test('every physics case in qa/cases.mjs is implemented here', () => {
  const missing = CASES.filter((c) => c.area === 'physics' && !done.has(c.id)).map((c) => c.id);
  assert.deepEqual(missing, []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  diffractionCutoff, diffractionMtf, detectorMtf, motionMtf, mtfBudget, mtfCrossing, mtfCurve,
  extinctionFromVisibility, transmission, rangeForTransmission, attenuationDb,
  dataRate, storageGb, motionBlur, linkBudget, linkBudgetMaxRange,
} from '../src/lib/tools.js';
import { normalizeSystem, systemFromSearch, systemToSearch, SYSTEM_DEFAULTS } from '../src/lib/system.js';

test('diffraction cut-off is D/λ', () => {
  // 35 mm / f2 → D = 17.5 mm, λ = 10 µm = 0.01 mm → 1.75 cycles/mrad
  assert.ok(Math.abs(diffractionCutoff(35, 2, 10) - 1.75) < 1e-12);
  assert.equal(diffractionCutoff(0, 2, 10), 0);
});

test('diffraction MTF: 1 at DC, 0 at cut-off, monotonically decreasing', () => {
  const c = 2;
  assert.equal(diffractionMtf(0, c), 1);
  assert.equal(diffractionMtf(2, c), 0);
  assert.equal(diffractionMtf(3, c), 0);
  let prev = 1;
  for (let nu = 0.1; nu < 2; nu += 0.1) {
    const m = diffractionMtf(nu, c);
    assert.ok(m <= prev + 1e-12, 'not monotonic at ' + nu);
    assert.ok(m >= 0 && m <= 1);
    prev = m;
  }
});

test('detector and motion MTF are sinc-like with zeros at 1/width', () => {
  const ifov = 0.5;
  assert.equal(detectorMtf(0, ifov), 1);
  assert.ok(Math.abs(detectorMtf(1 / ifov, ifov)) < 1e-12);
  assert.equal(detectorMtf(0, ifov), 1);
  const blur = 0.4;
  assert.equal(motionMtf(0, blur), 1);
  assert.ok(Math.abs(motionMtf(1 / blur, blur)) < 1e-12);
  assert.equal(motionMtf(0.3, 0), 1);
});

test('mtfBudget multiplies components and mtfCrossing hits the level', () => {
  const config = { focalMm: 35, fNumber: 2, wavelengthUm: 10, ifovMrad: 0.343, fillFactor: 1, blurMrad: 0.1 };
  const b = mtfBudget(config, 0.5);
  assert.ok(Math.abs(b.total - b.diffraction * b.detector * b.motion) < 1e-12);
  const nu50 = mtfCrossing(config, 0.5);
  assert.ok(nu50 > 0);
  assert.ok(Math.abs(mtfBudget(config, nu50).total - 0.5) < 1e-6);
  assert.equal(mtfCurve(config, 10).length, 11);
});

test('atmosphere: Koschmieder extinction, transmission and inverse', () => {
  const sigma = extinctionFromVisibility(23);
  assert.ok(Math.abs(sigma - 0.1701) < 0.001);
  assert.ok(Math.abs(transmission(sigma, 5) - Math.exp(-sigma * 5)) < 1e-12);
  assert.ok(Math.abs(rangeForTransmission(sigma, 0.5) - Math.log(2) / sigma) < 1e-12);
  assert.equal(rangeForTransmission(0, 0.5), Infinity);
  assert.ok(Math.abs(attenuationDb(0.5) - 3.0103) < 0.001);
});

test('data rate and storage', () => {
  const d = dataRate({ width: 1920, height: 1080, bitDepth: 12, fps: 30, compression: 1, overhead: 0 });
  assert.ok(Math.abs(d.rawMbps - 746.496) < 1e-9);
  assert.ok(Math.abs(d.payloadMbps - 746.496) < 1e-9);
  const c = dataRate({ width: 1920, height: 1080, bitDepth: 12, fps: 30, compression: 10, overhead: 0.05 });
  assert.ok(Math.abs(c.payloadMbps - 78.38208) < 1e-6);
  assert.ok(Math.abs(storageGb(c.payloadMbps, 3600) - 35.2719) < 0.01);
});

test('motion blur in pixels and maximum exposure', () => {
  const m = motionBlur({ rateDegPerSec: 10, exposureMs: 10, ifovMrad: 0.343 });
  const rateMrad = 10 * (Math.PI / 180) * 1000;
  assert.ok(Math.abs(m.rateMradPerSec - rateMrad) < 1e-9);
  assert.ok(Math.abs(m.angleMrad - rateMrad * 0.01) < 1e-9);
  assert.ok(Math.abs(m.pixels - (rateMrad * 0.01) / 0.343) < 1e-9);
  assert.ok(Math.abs(m.maxExposureMs - (0.343 / rateMrad) * 1000) < 1e-9);
  assert.equal(motionBlur({ rateDegPerSec: 0, exposureMs: 5, ifovMrad: 1 }).pixels, 0);
});

test('link budget: resolved target follows 1/R², small target falls faster', () => {
  const base = {
    powerW: 1, divergenceMrad: 1, targetSizeM: 10, reflectivity: 0.1, apertureMm: 50,
    transmission: 0.8, wavelengthUm: 1.06, qe: 0.7, pulseNs: 100, readNoise: 50, darkCurrent: 1000,
  };
  const near = linkBudget({ ...base, rangeKm: 0.5 });
  const far = linkBudget({ ...base, rangeKm: 1 });
  assert.ok(near.targetResolved && far.targetResolved, 'target should be resolved at short range');
  assert.ok(Math.abs(near.receivedW / far.receivedW - 4) < 1e-6, 'resolved target should scale as 1/R²');
  const veryFar = linkBudget({ ...base, rangeKm: 50 });
  assert.equal(veryFar.targetResolved, false);
  assert.ok(near.receivedW > veryFar.receivedW);
  assert.ok(near.snr > far.snr && far.snr > veryFar.snr);
});

test('linkBudgetMaxRange reaches the SNR threshold', () => {
  const input = {
    powerW: 1, divergenceMrad: 1, targetSizeM: 5, reflectivity: 0.1, apertureMm: 50,
    transmission: 0.8, wavelengthUm: 1.06, qe: 0.7, pulseNs: 100, readNoise: 20, darkCurrent: 0,
  };
  const r = linkBudgetMaxRange(input, 10);
  assert.ok(isFinite(r) && r > 0);
  assert.ok(Math.abs(linkBudget({ ...input, rangeKm: r }).snr - 10) < 1e-3);
});

test('system config normalisation and URL round-trip', () => {
  const s = normalizeSystem({ width: '1280', height: '720.4', pitch: '10', focal: '50', wavelength: '4', range: '2.5' });
  assert.deepEqual(s, { width: 1280, height: 720, pitch: 10, focal: 50, wavelength: 4, range: 2.5 });
  assert.deepEqual(normalizeSystem({ width: -5, pitch: 'abc' }), SYSTEM_DEFAULTS);
  const search = systemToSearch(s);
  assert.deepEqual(systemFromSearch(search), s);
  assert.equal(systemFromSearch('?res=640x480&wl=8').wavelength, 8);
});

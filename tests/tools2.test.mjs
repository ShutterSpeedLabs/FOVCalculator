import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pixelMatchedFNumber, optimalAperture, rollingShutter, quantization, binning,
  craMismatch, range50Km, detectionProbability, apparentThermalContrast,
  friedParameter, BANDS, spectralTransmission, laserIrradiance, lidarPointDensity,
  strehlFromRms, stereoDepth, swapBudget, slantedEdge, edgeSampleIntensity,
  projectedAreaBox,
} from '../src/lib/tools2.js';

test('optimal aperture: pixel-matched f-number and scan', () => {
  assert.ok(Math.abs(pixelMatchedFNumber(12, 0.55) - 12 / (2.44 * 0.55)) < 1e-12);
  const r = optimalAperture({ pitchUm: 3, wavelengthUm: 0.55, focalMm: 50, focusM: 5 });
  assert.ok(r.recommended.fNumber >= 2 && r.recommended.fNumber <= 2.8);
  assert.ok(r.rows.every((x) => x.totalDofM > 0 && isFinite(x.totalDofM)));
});

test('rolling shutter skew scales with rate and readout', () => {
  const base = { readoutMs: 10, exposureMs: 5, ifovMrad: 0.343 };
  const slow = rollingShutter({ ...base, rateDegPerSec: 10 });
  const fast = rollingShutter({ ...base, rateDegPerSec: 20 });
  assert.ok(Math.abs(fast.skewPx - 2 * slow.skewPx) < 1e-9);
  assert.ok(slow.maxRateFor1Px > 0);
});

test('quantisation: step halves per bit and effective bits rise', () => {
  const a = quantization({ bits: 8, fullWell: 20000, readNoise: 5 });
  const b = quantization({ bits: 12, fullWell: 20000, readNoise: 5 });
  assert.ok(Math.abs(b.stepElectrons - a.stepElectrons / 16) < 1e-9);
  assert.ok(b.effectiveBits > a.effectiveBits);
  assert.ok(Math.abs(b.snrDb - (6.0206 * 12 + 1.7609)) < 1e-9);
});

test('binning reduces resolution and data rate by mode squared', () => {
  const one = binning({ width: 640, height: 480, pitchUm: 12, focalMm: 35, mode: 1, bitDepth: 12, fps: 30 });
  const two = binning({ width: 640, height: 480, pitchUm: 12, focalMm: 35, mode: 2, bitDepth: 12, fps: 30 });
  assert.equal(two.effWidth, 320);
  assert.ok(Math.abs(two.rawMbps - one.rawMbps / 4) < 1e-9);
  assert.ok(Math.abs(two.ifovMrad - 2 * one.ifovMrad) < 1e-12);
});

test('CRA mismatch: zero delta is lossless, risk grades rise', () => {
  assert.equal(craMismatch({ lensCraDeg: 10, sensorCraDeg: 10 }).relativeIllumination, 1);
  assert.equal(craMismatch({ lensCraDeg: 10, sensorCraDeg: 10 }).risk, 'low');
  assert.equal(craMismatch({ lensCraDeg: 20, sensorCraDeg: 10 }).risk, 'high');
});

test('TTP: probability is 0.5 at R50 and falls with range', () => {
  const r50 = range50Km({ targetCdM: 1.8, ifovMrad: 0.343, lp: 1 });
  assert.ok(Math.abs(detectionProbability({ rangeKm: r50, targetCdM: 1.8, ifovMrad: 0.343, lp: 1 }) - 0.5) < 1e-12);
  const near = detectionProbability({ rangeKm: r50 / 2, targetCdM: 1.8, ifovMrad: 0.343, lp: 1 });
  const far = detectionProbability({ rangeKm: r50 * 2, targetCdM: 1.8, ifovMrad: 0.343, lp: 1 });
  assert.ok(near > 0.5 && far < 0.5);
});

test('thermal contrast: blackbody target keeps intrinsic delta at zero range', () => {
  const r = apparentThermalContrast({ targetK: 310, bgK: 288, emissivity: 1, ambientK: 288, sigmaPerKm: 0.2, rangeKm: 0 });
  assert.ok(Math.abs(r.apparentDeltaK - 22) < 0.5);
  const far = apparentThermalContrast({ targetK: 310, bgK: 288, emissivity: 1, ambientK: 288, sigmaPerKm: 0.2, rangeKm: 20 });
  assert.ok(Math.abs(far.apparentDeltaK) < Math.abs(r.apparentDeltaK));
});

test('turbulence: stronger Cn2 shrinks r0 and grows seeing', () => {
  const weak = friedParameter({ wavelengthUm: 10, cn2: 1e-15, rangeKm: 5 });
  const strong = friedParameter({ wavelengthUm: 10, cn2: 1e-13, rangeKm: 5 });
  assert.ok(strong.r0M < weak.r0M);
  assert.ok(strong.seeingUrad > weak.seeingUrad);
});

test('spectral bands transmit less over range', () => {
  assert.equal(BANDS.length, 4);
  assert.ok(spectralTransmission(0.2, 1) > spectralTransmission(0.2, 5));
  assert.equal(spectralTransmission(0.2, 0), 1);
});

test('laser irradiance falls with range and NOHD is consistent', () => {
  const input = { powerW: 10, divergenceMrad: 1, transmission: 0.9, mpeMwCm2: 1 };
  const at = laserIrradiance({ ...input, rangeKm: 1 });
  const atNohd = laserIrradiance({ ...input, rangeKm: at.nohdKm });
  assert.ok(Math.abs(atNohd.irradianceMwCm2 - 1) < 0.05, 'NOHD irradiance ' + atNohd.irradianceMwCm2);
  assert.ok(at.irradianceMwCm2 > 1);
});

test('LiDAR density falls as 1/R²', () => {
  const input = { prfHz: 100000, scanHz: 10, channels: 32, verticalFovMrad: 30 };
  const near = lidarPointDensity({ ...input, rangeKm: 1 });
  const far = lidarPointDensity({ ...input, rangeKm: 2 });
  assert.ok(Math.abs(near.pointsPerM2 / far.pointsPerM2 - 4) < 0.01);
  assert.equal(near.pulsesPerRev, 10000);
});

test('Strehl: 1 at zero error, ~0.8 at λ/14', () => {
  assert.equal(strehlFromRms(0), 1);
  assert.ok(Math.abs(strehlFromRms(1 / 14) - 0.8) < 0.02);
});

test('stereo error is quadratic in range', () => {
  const input = { baselineM: 0.12, focalMm: 35, pitchUm: 12, disparityAccuracyPx: 0.2 };
  const near = stereoDepth({ ...input, rangeM: 10 });
  const far = stereoDepth({ ...input, rangeM: 20 });
  assert.ok(Math.abs(far.errorM / near.errorM - 4) < 1e-9);
});

test('SWaP budget sums loads and battery life', () => {
  const r = swapBudget({ sensorW: 3, processorW: 8, transmitterW: 20, duty: 0.2, coolingHeatW: 5, cop: 2.5, batteryWh: 200 });
  assert.ok(Math.abs(r.totalW - (3 + 8 + 4 + 2)) < 1e-12);
  assert.ok(Math.abs(r.batteryHours - 200 / 17) < 1e-9);
});

test('slanted edge oversampling and ESF midpoint', () => {
  const r = slantedEdge({ angleDeg: 5, sigmaPx: 1, pitchUm: 12 });
  assert.ok(Math.abs(r.oversampling - 1 / Math.sin((5 * Math.PI) / 180)) < 1e-9);
  assert.ok(Math.abs(edgeSampleIntensity(0, 1) - 0.5) < 1e-6);
  assert.ok(edgeSampleIntensity(-3, 1) < 0.01 && edgeSampleIntensity(3, 1) > 0.99);
});

test('projected area: face-on equals the face, corner is the maximum', () => {
  const dims = { lengthM: 6, widthM: 2.5, heightM: 2 };
  const front = projectedAreaBox({ ...dims, azimuthDeg: 0, elevationDeg: 0 });
  assert.ok(Math.abs(front.areaM2 - 5) < 1e-9);
  const corner = projectedAreaBox({ ...dims, azimuthDeg: 45, elevationDeg: 30 });
  assert.ok(corner.fractionOfMax <= 1 && corner.fractionOfMax > front.fractionOfMax);
});

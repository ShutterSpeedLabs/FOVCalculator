import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fovSolver, magnificationChain, accuracyPlanner, heightTiltError,
  thermalExpansion, MATERIALS, usaf1951, telecentricRange, closeUpRings,
  distortionVignetting, illuminationGeometry, laserTriangulation,
  ledStrobe, lineScan, encoderSync,
} from '../src/lib/industrial.js';

test('FOV solver: object field from sensor, focal length and distance', () => {
  const r = fovSolver({ width: 1000, height: 800, pitchUm: 5, focalMm: 50, workingDistanceMm: 500, targetWidthMm: 50 });
  assert.ok(Math.abs(r.sensorW - 5) < 1e-12);
  assert.ok(Math.abs(r.fovW - 50) < 1e-12);
  assert.ok(Math.abs(r.fovH - 40) < 1e-12);
  assert.ok(Math.abs(r.mmPerPx - 0.05) < 1e-12);
  assert.ok(Math.abs(r.focalForTarget - 50) < 1e-12, 'target width equal to FOV needs the same focal');
});

test('magnification chain: image size and mm per pixel', () => {
  const r = magnificationChain({ focalMm: 50, objectDistanceMm: 200, objectSizeMm: 30, pitchUm: 5 });
  assert.ok(Math.abs(r.magnification - 1 / 3) < 1e-12);
  assert.ok(Math.abs(r.imageSizeMm - 10) < 1e-12);
  assert.ok(Math.abs(r.mmPerPx - 0.015) < 1e-12);
  assert.equal(magnificationChain({ focalMm: 50, objectDistanceMm: 40, objectSizeMm: 1, pitchUm: 5 }).magnification, Infinity);
});

test('accuracy planner: averaging edges reduces uncertainty', () => {
  const single = accuracyPlanner({ mmPerPx: 0.05, subpixelPx: 0.1, edges: 1, toleranceMm: 0.01 });
  const four = accuracyPlanner({ mmPerPx: 0.05, subpixelPx: 0.1, edges: 4, toleranceMm: 0.01 });
  assert.ok(Math.abs(single.singleEdgeMm - 0.005) < 1e-12);
  assert.ok(Math.abs(four.averagedMm - 0.0025) < 1e-12);
  assert.equal(four.passes, true);
});

test('height and tilt errors add in quadrature', () => {
  const r = heightTiltError({ heightMm: 10, tiltDeg: 0, featureMm: 5, focalMm: 50, width: 1000, pitchUm: 5 });
  assert.ok(Math.abs(r.heightShiftMm - 0.5) < 1e-12);
  assert.ok(Math.abs(r.totalMm - 0.5) < 1e-12);
  const tilted = heightTiltError({ heightMm: 0, tiltDeg: 45, featureMm: 2, focalMm: 50, width: 1000, pitchUm: 5 });
  assert.ok(Math.abs(tilted.tiltErrorMm - 2) < 1e-9);
});

test('thermal expansion of a 100 mm steel bar', () => {
  const r = thermalExpansion({ lengthMm: 100, deltaTK: 10, alphaPpm: MATERIALS.steel });
  assert.ok(Math.abs(r.deltaUm - 11.7) < 1e-9);
  assert.ok(Math.abs(r.ppm - 117) < 1e-9);
});

test('USAF 1951: group/element to line pairs and bar width', () => {
  const first = usaf1951({ group: 0, element: 1 });
  assert.equal(first.lpmm, 1);
  assert.equal(first.barWidthUm, 500);
  const g5 = usaf1951({ group: 5, element: 6 });
  assert.ok(Math.abs(g5.lpmm - 2 ** (5 + 5 / 6)) < 1e-12);
});

test('telecentric range: one-pixel depth and residual shift', () => {
  const r = telecentricRange({ fNumber: 2, m: 0, pitchUm: 12 });
  assert.ok(Math.abs(r.halfAngleRad - Math.atan(0.25)) < 1e-12);
  assert.ok(Math.abs(r.onePxDepthMm - 0.024) < 1e-9);
  assert.equal(r.shiftAtDepthMm, 0);
  assert.ok(telecentricRange({ fNumber: 2, m: 0, pitchUm: 12, residualAngleMrad: 1 }).shiftAtDepthMm > 0);
});

test('close-up ring increases magnification and exposure', () => {
  const r = closeUpRings({ focalMm: 50, objectDistanceMm: 1000, ringMm: 25 });
  assert.ok(Math.abs(r.m0 - 50 / 950) < 1e-12);
  assert.ok(Math.abs(r.m1 - (50 / 950 + 0.5)) < 1e-12);
  assert.ok(r.objectDistanceChangeMm > 0);
  assert.ok(r.exposureFactor > 1);
});

test('distortion shifts pixels and cos4 vignettes the field', () => {
  const r = distortionVignetting({ distortionPct: 2, imageHalfWidthPx: 1000, focalMm: 50, imageHeightMm: 10 });
  assert.ok(Math.abs(r.shiftPx - 20) < 1e-12);
  assert.ok(r.relativeIllumination < 1 && r.relativeIllumination > 0.9);
});

test('illumination geometry: lit field and backlight size', () => {
  const r = illuminationGeometry({ fovMm: 100, objectDistanceMm: 200, backlightDistanceMm: 300, halfAngleDeg: 30 });
  assert.ok(Math.abs(r.litDiameterMm - 2 * 200 * Math.tan(Math.PI / 6)) < 1e-9);
  assert.ok(Math.abs(r.backlightMm - 150) < 1e-9);
  assert.ok(r.marginMm > 0);
});

test('laser triangulation: line length and height per pixel', () => {
  const r = laserTriangulation({ workingDistanceMm: 200, lineAngleDeg: 60, triangulationAngleDeg: 30, focalMm: 50, pitchUm: 5 });
  assert.ok(Math.abs(r.lineLengthMm - 2 * 200 * Math.tan(Math.PI / 6)) < 1e-9);
  assert.ok(Math.abs(r.heightUmPerPx - (0.005 * 200) / (50 * Math.tan(Math.PI / 6)) * 1000) < 1e-9);
});

test('LED strobe: duty, average power and motion during the pulse', () => {
  const r = ledStrobe({ pulseUs: 100, frequencyHz: 100, peakPowerW: 100, speedMmS: 1000, mmPerPx: 0.1 });
  assert.ok(Math.abs(r.duty - 0.01) < 1e-12);
  assert.ok(Math.abs(r.averagePowerW - 1) < 1e-12);
  assert.ok(Math.abs(r.motionMm - 0.1) < 1e-12);
  assert.ok(Math.abs(r.motionPx - 1) < 1e-12);
  assert.ok(Math.abs(r.maxPulseUsForHalfPx - 50) < 1e-12);
});

test('line scan: line rate, data rate and exposure', () => {
  const r = lineScan({ conveyorMmS: 100, objectPxUm: 50, widthPx: 2000, bitDepth: 12 });
  assert.ok(Math.abs(r.mmPerLine - 0.05) < 1e-12);
  assert.ok(Math.abs(r.lineRateHz - 2000) < 1e-9);
  assert.ok(Math.abs(r.dataRateMbps - 48) < 1e-9);
  assert.ok(Math.abs(r.maxExposureUs - 500) < 1e-9);
});

test('encoder sync: ticks per object pixel and divider', () => {
  const r = encoderSync({ encoderPulsesPerMm: 100, objectPxUm: 50 });
  assert.ok(Math.abs(r.umPerTick - 10) < 1e-12);
  assert.ok(Math.abs(r.ticksPerPx - 5) < 1e-12);
  assert.equal(r.divider, 5);
});

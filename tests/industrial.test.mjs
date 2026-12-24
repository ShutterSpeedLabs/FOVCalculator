import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fovSolver, magnificationChain, accuracyPlanner, heightTiltError,
  thermalExpansion, MATERIALS, usaf1951, telecentricRange, closeUpRings,
  distortionVignetting, illuminationGeometry, laserTriangulation,
  ledStrobe, lineScan, encoderSync,
  interfaceBandwidth, INTERFACES, colourPipeline, triggerTiming,
  lensSensorCompatibility, telecentricComparison, polarisation, filterSelector,
  chromaticAberration, resolutionSelector, defectDetectability, occlusionCheck,
  calibrationBudget, gaugeRR, throughput, inspectionRoi,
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
  // Published USAF table: group 2 element 3 = 5.04 lp/mm, 99.2 µm bars.
  const g2e3 = usaf1951({ group: 2, element: 3 });
  assert.ok(Math.abs(g2e3.lpmm - 5.04) < 0.005);
  assert.ok(Math.abs(g2e3.barWidthUm - 99.2) < 0.1);
});

test('USAF 1951: magnification decides sampling on the sensor', () => {
  const unity = usaf1951({ group: 2, element: 3, magnification: 1, pitchUm: 12 });
  assert.ok(Math.abs(unity.pxPerBar - 99.21 / 12) < 0.01);
  assert.equal(unity.verdict, 'resolvable');
  const reduced = usaf1951({ group: 2, element: 3, magnification: 0.1, pitchUm: 12 });
  assert.ok(Math.abs(reduced.imageBarUm - 9.921) < 0.01);
  assert.equal(reduced.verdict, 'beyond sampling');
  assert.equal(usaf1951({ group: 2, element: 3, magnification: 0.15, pitchUm: 12 }).verdict, 'marginal');
});

test('telecentric range: one-pixel depth and residual shift', () => {
  const r = telecentricRange({ fNumber: 2, m: 0, pitchUm: 12 });
  assert.ok(Math.abs(r.halfAngleRad - Math.atan(0.25)) < 1e-12);
  assert.ok(Math.abs(r.onePxDepthMm - 0.024) < 1e-9);
  assert.equal(r.shiftAtDepthMm, 0);
  // 1 mrad residual chief-ray angle over 0.024 mm of depth → 0.024 µm of shift.
  const tilted = telecentricRange({ fNumber: 2, m: 0, pitchUm: 12, residualAngleMrad: 1 });
  assert.ok(Math.abs(tilted.shiftAtDepthMm - 0.024 * Math.tan(0.001)) < 1e-12);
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

test('interface bandwidth: max frame rate and utilisation', () => {
  const r = interfaceBandwidth({ interfaceKey: 'gige', widthPx: 640, heightPx: 480, bitDepth: 12, fps: 30 });
  assert.ok(Math.abs(r.frameMb - 3.6864) < 1e-12);
  assert.ok(Math.abs(r.maxFps - 1000 / 3.6864) < 1e-9);
  assert.ok(r.utilisation > 0 && r.utilisation < 0.2);
  assert.equal(INTERFACES.usb3.mbps, 5000);
  assert.ok(interfaceBandwidth({ interfaceKey: 'usb3', widthPx: 640, heightPx: 480, bitDepth: 12 }).maxFps > r.maxFps);
});

test('colour pipeline: Bayer sampling and white-balance gains', () => {
  const r = colourPipeline({ widthPx: 1000, heightPx: 1000, bayer: 'RGGB', illuminantK: 5000 });
  assert.equal(r.pattern, 'RGGB');
  assert.equal(r.pixelsPerColour, 250000);
  assert.equal(r.greenPixels, 500000);
  assert.ok(r.whiteBalanceGain.r > 1 && r.whiteBalanceGain.b > 1, 'red and blue need gain at a 5000 K source');
  assert.equal(r.whiteBalanceGain.g, 1);
});

test('trigger timing: jitter, latency and max line rate', () => {
  const r = triggerTiming({ latencyUs: 100, jitterUs: 10, strobeDelayUs: 20, speedMmS: 1000, mmPerPx: 0.1, exposureUs: 100 });
  assert.ok(Math.abs(r.jitterPx - 0.1) < 1e-12);
  assert.ok(Math.abs(r.latencyDistanceMm - 0.1) < 1e-12);
  assert.equal(r.totalDelayUs, 120);
  assert.equal(r.maxLineRateHz, 10000);
});

test('lens–sensor compatibility: image circle coverage and back focus', () => {
  const fits = lensSensorCompatibility({ imageCircleMm: 11, widthPx: 640, heightPx: 480, pitchUm: 12, mountFlangeMm: 17.5, lensFlangeMm: 17.5 });
  assert.ok(Math.abs(fits.diagonalMm - 9.6) < 1e-12);
  assert.equal(fits.fits, true);
  assert.equal(fits.coverage, 1);
  const small = lensSensorCompatibility({ imageCircleMm: 8, widthPx: 640, heightPx: 480, pitchUm: 12, mountFlangeMm: 17.5, lensFlangeMm: 20 });
  assert.equal(small.fits, false);
  assert.ok(Math.abs(small.coverage - 8 / 9.6) < 1e-12);
  assert.ok(Math.abs(small.backFocusMarginMm - 2.5) < 1e-12);
});

test('telecentric comparison: perspective shift at the field edge', () => {
  const r = telecentricComparison({ heightMm: 10, fovMm: 100, focalMm: 50, widthPx: 1000, pitchUm: 5 });
  assert.ok(Math.abs(r.workingDistanceMm - 1000) < 1e-9);
  assert.ok(Math.abs(r.entocentricShiftMm - 0.5) < 1e-12);
  assert.ok(Math.abs(r.entocentricShiftPx - 5) < 1e-9);
  assert.equal(r.telecentricShiftMm, 0);
});

test('polarisation: Stokes parameters, DoP and angle', () => {
  const linear = polarisation({ i0: 100, i45: 50, i90: 0, i135: 50 });
  assert.ok(Math.abs(linear.doP - 1) < 1e-12);
  assert.ok(Math.abs(linear.angleDeg) < 1e-12);
  assert.ok(Math.abs(linear.crossedTransmission) < 1e-12);
  const natural = polarisation({ i0: 100, i45: 100, i90: 100, i135: 100 });
  assert.ok(Math.abs(natural.doP) < 1e-12);
  assert.ok(Math.abs(natural.crossedTransmission - 1) < 1e-12);
});

test('filter selector: ND and polariser stack into exposure compensation', () => {
  const r = filterSelector({ bandLowNm: 500, bandHighNm: 600, signalNm: 550, ndDensity: 1, polariserLossPct: 50 });
  assert.equal(r.pass, 1);
  assert.ok(Math.abs(r.total - 0.05) < 1e-12);
  assert.ok(Math.abs(r.exposureFactor - 20) < 1e-9);
  assert.ok(Math.abs(r.stopsLost - Math.log2(20)) < 1e-9);
  const blocked = filterSelector({ bandLowNm: 500, bandHighNm: 600, signalNm: 650, ndDensity: 0, polariserLossPct: 0 });
  assert.equal(blocked.total, 0);
  assert.equal(blocked.exposureFactor, Infinity);
});

test('lateral chromatic aberration in pixels', () => {
  const r = chromaticAberration({ lateralCaUm: 3, pitchUm: 12, fieldHalfMm: 5 });
  assert.ok(Math.abs(r.shiftPx - 0.25) < 1e-12);
  assert.ok(Math.abs(r.shiftAtHalfFieldPx - 0.125) < 1e-12);
});

test('resolution selector: required pixels and pass/fail', () => {
  const r = resolutionSelector({ fovWidthMm: 100, minFeatureMm: 0.1, requiredPxPerFeature: 3, widthPx: 1000, heightPx: 800 });
  assert.ok(Math.abs(r.requiredPxWidth - 3000) < 1e-9);
  assert.ok(Math.abs(r.requiredMp - 7.2) < 1e-9);
  assert.ok(Math.abs(r.currentPxPerFeature - 1) < 1e-12);
  assert.equal(r.passes, false);
});

test('defect detectability: Rose model SNR grows with defect area', () => {
  // 5 px across → 25 px; per-pixel SNR 0.2·1000/50 = 4; integrated 4·√25 = 20.
  const r = defectDetectability({ defectMm: 0.5, mmPerPx: 0.1, contrastPct: 20, signalElectrons: 1000, noiseElectrons: 50 });
  assert.ok(Math.abs(r.defectPx - 5) < 1e-12);
  assert.ok(Math.abs(r.pixelSnr - 4) < 1e-12);
  assert.ok(Math.abs(r.snr - 20) < 1e-9);
  assert.equal(r.detectable, true);
  // Half a pixel across covers a quarter pixel: contrast is diluted to 25%.
  const tiny = defectDetectability({ defectMm: 0.05, mmPerPx: 0.1, contrastPct: 20, signalElectrons: 1000, noiseElectrons: 20 });
  assert.ok(Math.abs(tiny.snr - 2.5) < 1e-9);
  assert.equal(tiny.detectable, false);
  const sizes = [0.1, 0.5, 2].map((d) => defectDetectability({ defectMm: d, mmPerPx: 0.1, contrastPct: 20, signalElectrons: 1000, noiseElectrons: 20 }).snr);
  assert.ok(sizes[0] < sizes[1] && sizes[1] < sizes[2]);
});

test('occlusion: clearance and viewing-angle limit', () => {
  const blocked = occlusionCheck({ featureDepthMm: 10, openingMm: 20, cameraAngleDeg: 45 });
  assert.ok(Math.abs(blocked.offsetMm - 10) < 1e-9);
  assert.equal(blocked.visible, false);
  const ok = occlusionCheck({ featureDepthMm: 10, openingMm: 20, cameraAngleDeg: 30 });
  assert.equal(ok.visible, true);
  assert.ok(Math.abs(ok.viewAngleLimitDeg - 45) < 1e-9);
});

test('calibration uncertainty budget', () => {
  const r = calibrationBudget({ targetPitchErrorUm: 5, residualPx: 0.5, mmPerPx: 0.1, points: 4, repeatabilityPx: 0.1 });
  assert.ok(Math.abs(r.residualMm - 0.05) < 1e-12);
  assert.ok(Math.abs(r.repeatMm - 0.01) < 1e-12);
  assert.ok(Math.abs(r.totalMm - Math.sqrt(0.05 ** 2 / 4 + 0.01 ** 2 + 0.005 ** 2)) < 1e-12);
  assert.ok(Math.abs(r.totalPx - r.totalMm / 0.1) < 1e-12);
});

test('gauge R&R: AIAG 6σ %tolerance, ndc from part variation', () => {
  const r = gaugeRR({ repeatabilityMm: 0.005, reproducibilityMm: 0.003, toleranceMm: 0.05, partVariationMm: 0.02 });
  assert.ok(Math.abs(r.grrMm - Math.hypot(0.005, 0.003)) < 1e-12);
  assert.ok(Math.abs(r.pctTolerance - 69.97) < 0.01);
  assert.equal(r.verdict, 'fail');
  assert.equal(r.ndc, 4); // ⌊1.41 · 0.02 / 0.005831⌋ = ⌊4.84⌋
  assert.ok(Number.isNaN(gaugeRR({ repeatabilityMm: 0.005, reproducibilityMm: 0.003, toleranceMm: 0.05 }).ndc));
  // 6 · 0.001414 / 0.1 = 8.5 % → excellent; 6 · 0.0029 / 0.06 = 29 % → conditional.
  assert.equal(gaugeRR({ repeatabilityMm: 0.001, reproducibilityMm: 0.001, toleranceMm: 0.1 }).verdict, 'excellent');
  assert.equal(gaugeRR({ repeatabilityMm: 0.0029, reproducibilityMm: 0, toleranceMm: 0.06 }).verdict, 'acceptable');
});

test('throughput: cycle time, parts per hour and exposure share', () => {
  const r = throughput({ exposureUs: 5000, processingMs: 20, transferMs: 5 });
  assert.equal(r.cycleMs, 30);
  assert.equal(r.partsPerHour, 120000);
  assert.ok(Math.abs(r.exposureShare - 16.6667) < 0.01);
});

test('inspection ROI: savings and payback', () => {
  const r = inspectionRoi({ manualSeconds: 60, autoSeconds: 10, hourlyCost: 50, setupHours: 4, systemCost: 5000, partsPerYear: 10000 });
  assert.equal(r.savedSeconds, 50);
  const perPart = (50 / 3600) * 50; // 0.694 per part
  assert.ok(Math.abs(r.savingPerPart - perPart) < 1e-12);
  assert.ok(Math.abs(r.annualSaving - perPart * 10000) < 1e-9); // 6944
  assert.equal(r.investment, 5200); // 5000 system + 4 h · 50
  assert.ok(Math.abs(r.paybackParts - 5200 / perPart) < 1e-6); // 7488 parts
  assert.ok(Math.abs(r.paybackMonths - 8.986) < 0.001);
  assert.ok(Math.abs(r.netFirstYear - (perPart * 10000 - 5200)) < 1e-9);
  assert.equal(inspectionRoi({ manualSeconds: 5, autoSeconds: 10, hourlyCost: 50, systemCost: 100, partsPerYear: 1 }).paybackMonths, Infinity);
});

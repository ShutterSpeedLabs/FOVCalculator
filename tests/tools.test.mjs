import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  diffractionCutoff, diffractionMtf, detectorMtf, motionMtf, mtfBudget, mtfCrossing, mtfCurve,
  extinctionFromVisibility, transmission, rangeForTransmission, attenuationDb,
  dataRate, storageGb, motionBlur, linkBudget, linkBudgetMaxRange, hoursToFillTb,
  imageDistance, magnification, objectDistanceForMagnification, imageDistanceForMagnification, imageHeight,
  entrancePupilMm, workingFNumber, numericalAperture, paraxialNA, fNumberFromNA, relativeIrradiance,
  coneSolidAngle, etendue, coneHalfAngle, lagrangeInvariant, etendueCoupling,
  airyDiameterUm, airyRadiusUm, rayleighUrad, dawesArcsec, cutoffCyclesPerMm, pixelsPerAiry,
  airyIntensity, sparrowUrad, angleToImageFrequency,
  hyperfocalMm, depthOfField, sensorSizeMm, imageCircleCoverage, sensorSummary,
  wienPeakUm, planckSpectralRadiance, bandRadiance, bandExitance, bandFraction, totalExitance,
  photonEnergyJ, imageIrradiance, radiometricChain, wellFill, saturationExposureMs,
  noiseBudget, dynamicRangeDb, dynamicRangeBits,
  photopicV, luminousEfficacy, luxToIrradiance, wattToLumens, radianceToLuminance, irradianceToLux,
  rayleighRangeM, beamRadiusMm, divergenceMrad, peakIntensity, focusedWaistMm,
  averagedSnr, unambiguousRangeKm, averagePowerW,
} from '../src/lib/tools.js';
import { normalizeSystem, systemFromSearch, systemToSearch, SYSTEM_DEFAULTS } from '../src/lib/system.js';
import { parseStore, mergeToolSettings, settingsFor, toolValuesFromSearch, mergeSearch } from '../src/lib/persist.js';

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

test('imaging equation: conjugate distances and magnification are consistent', () => {
  const f = 50;
  const s = 1000;
  const sp = imageDistance(f, s);
  assert.ok(Math.abs(sp - (50 * 1000) / 950) < 1e-9);
  assert.ok(Math.abs(1 / f - (1 / s + 1 / sp)) < 1e-12, 'lens equation must hold');
  const m = magnification(f, s);
  assert.ok(Math.abs(m - 50 / 950) < 1e-12);
  assert.ok(Math.abs(objectDistanceForMagnification(f, m) - s) < 1e-9);
  assert.ok(Math.abs(imageDistanceForMagnification(f, m) - sp) < 1e-9);
  assert.equal(imageDistance(50, 50), Infinity);
  assert.equal(imageHeight(2, 3), 6);
});

test('stops and f-number: pupil, working f/#, NA round-trip', () => {
  assert.equal(entrancePupilMm(50, 2), 25);
  assert.equal(workingFNumber(2, 0.5), 3);
  const na = numericalAperture(2, 0);
  assert.ok(Math.abs(na - Math.sin(Math.atan(1 / 4))) < 1e-12);
  assert.ok(Math.abs(paraxialNA(2, 0) - 0.25) < 1e-12);
  assert.ok(Math.abs(fNumberFromNA(na, 0) - 2) < 1e-9);
  assert.equal(relativeIrradiance(4, 2), 0.25);
});

test('étendue and optical invariant', () => {
  assert.ok(Math.abs(coneSolidAngle(0.1) - Math.PI * Math.sin(0.1) ** 2) < 1e-12);
  assert.ok(Math.abs(etendue(100, 0.1) - 100 * Math.PI * Math.sin(0.1) ** 2) < 1e-12);
  assert.ok(Math.abs(coneHalfAngle(2, 0) - Math.atan(0.25)) < 1e-12);
  assert.equal(lagrangeInvariant(1, 5, 0.1), 0.5);
  // A source with less étendue than the receiver couples fully; a larger one is clipped.
  assert.equal(etendueCoupling(2, 6), 1);
  assert.equal(etendueCoupling(8, 6), 0.75);
  assert.equal(etendueCoupling(1, 0), 0);
  assert.equal(etendueCoupling(0, 5), 1);
  assert.equal(coneSolidAngle(Math.PI), Math.PI, 'half-angle beyond 90° clamps');
});

test('diffraction and resolution limits', () => {
  assert.ok(Math.abs(airyDiameterUm(10, 2) - 48.8) < 1e-9);
  assert.ok(Math.abs(airyRadiusUm(10, 2) - 24.4) < 1e-9);
  assert.ok(Math.abs(rayleighUrad(10, 35) - (1.22 * 10 * 1000) / 35) < 1e-9);
  assert.ok(Math.abs(dawesArcsec(100) - 1.16) < 1e-9);
  // Image-plane cut-off 1/(λN): 10 µm at f/2 → 50 cy/mm; 0.55 µm at f/4 → 454.5 cy/mm.
  assert.equal(cutoffCyclesPerMm(10, 2), 50);
  assert.ok(Math.abs(cutoffCyclesPerMm(0.55, 4) - 454.545) < 0.001);
  assert.equal(cutoffCyclesPerMm(10, 0), Infinity);
  assert.ok(Math.abs(pixelsPerAiry(12, 10, 2) - 48.8 / 12) < 1e-9);
  assert.equal(airyIntensity(0), 1);
  assert.ok(airyIntensity(3.8317) < 1e-6, 'first zero of the Airy pattern');
  const arcsecToUrad = (a) => (a / 206264.806) * 1e6;
  const sparrow = sparrowUrad(0.55, 100);
  const dawes = arcsecToUrad(dawesArcsec(100));
  const rayleigh = rayleighUrad(0.55, 100);
  assert.ok(sparrow > 0 && sparrow < dawes && dawes < rayleigh, `order: ${sparrow} < ${dawes} < ${rayleigh}`);
  // Dawes scales with wavelength, so the ordering holds in the LWIR too.
  const wl = 10;
  const ap = 17.5;
  const dawesLwir = arcsecToUrad(dawesArcsec(ap, wl));
  assert.ok(sparrowUrad(wl, ap) < dawesLwir && dawesLwir < rayleighUrad(wl, ap), 'LWIR ordering');
  assert.ok(Math.abs(dawesArcsec(ap, wl) / dawesArcsec(ap) - wl / 0.55) < 1e-12);
});

test('angular frequency converts to image plane at detector Nyquist', () => {
  const ifovMrad = (0.012 / 35) * 1000;
  const nuNyquist = 1 / (2 * ifovMrad);
  assert.ok(Math.abs(angleToImageFrequency(nuNyquist, 35) - 1 / (2 * 0.012)) < 1e-9);
});

test('depth of field: hyperfocal and near/far limits', () => {
  const H = hyperfocalMm(35, 2, 0.03);
  assert.ok(Math.abs(H - (35 * 35) / (2 * 0.03) - 35) < 1e-9);
  const dof = depthOfField(35, 2, 5, 30);
  assert.ok(Math.abs(dof.nearM - 4.0222) < 0.01, 'near ' + dof.nearM);
  assert.ok(Math.abs(dof.farM - 6.6069) < 0.01, 'far ' + dof.farM);
  assert.ok(dof.totalM > 0);
  assert.equal(depthOfField(35, 2, 100, 30).farM, Infinity, 'beyond hyperfocal the far limit is infinite');
});

test('sensor format and image-circle coverage', () => {
  const s = sensorSizeMm(640, 480, 12);
  assert.ok(Math.abs(s.widthMm - 7.68) < 1e-12);
  assert.ok(Math.abs(s.heightMm - 5.76) < 1e-12);
  assert.ok(Math.abs(s.diagonalMm - 9.6) < 1e-12);
  assert.ok(Math.abs(s.areaMm2 - 44.2368) < 1e-9);
  assert.ok(Math.abs(imageCircleCoverage(8, 9.6) - 8 / 9.6) < 1e-12);
  assert.equal(imageCircleCoverage(20, 9.6), 1);
  const sum = sensorSummary(1920, 1080);
  assert.ok(Math.abs(sum.megapixels - 2.0736) < 1e-9);
  assert.equal(sum.aspectLabel, '16:9');
  assert.equal(sensorSummary(640, 480).aspectLabel, '4:3');
});

test('blackbody: Wien peak, Planck radiance and band fraction', () => {
  assert.ok(Math.abs(wienPeakUm(300) - 9.6592) < 0.001);
  assert.ok(wienPeakUm(5800) > 0.4 && wienPeakUm(5800) < 0.6);
  const L300 = planckSpectralRadiance(300, 10);
  assert.ok(L300 > 0);
  assert.ok(planckSpectralRadiance(300, 10) < planckSpectralRadiance(400, 10), 'hotter body radiates more at 10 µm');
  assert.ok(Math.abs(totalExitance(300) - 5.670374419e-8 * 300 ** 4) < 1e-9);
  const wide = bandFraction(300, 0.1, 1000, 4000);
  assert.ok(Math.abs(wide - 1) < 0.01, 'almost all exitance in a huge band, got ' + wide);
  const lwir = bandFraction(300, 8, 12);
  assert.ok(lwir > 0 && lwir < wide);
  assert.ok(bandFraction(300, 8, 12) < bandFraction(300, 4, 20), 'wider band holds more');
  assert.ok(bandExitance(300, 8, 12) > 0);
  assert.ok(Math.abs(bandRadiance(300, 12, 8) - bandRadiance(300, 8, 12)) < 1e-12, 'band order does not matter');
});

test('radiometric chain: irradiance, photons and electrons', () => {
  const L = 1;
  assert.ok(Math.abs(imageIrradiance(L, 2, 0, 1) - Math.PI / 16) < 1e-12);
  assert.ok(imageIrradiance(L, 2, 0, 1) > imageIrradiance(L, 4, 0, 1), 'faster lens, more light');
  const e = photonEnergyJ(1);
  assert.ok(Math.abs(e - 1.98644586e-19) < 1e-25);
  const chain = radiometricChain({ radiance: 1, fNumber: 2, pitchUm: 12, exposureMs: 10, qe: 0.8, wavelengthUm: 10 });
  assert.ok(chain.photons > 0 && chain.electrons > 0);
  assert.ok(Math.abs(chain.electrons - chain.photons * 0.8) < 1e-12);
  assert.equal(wellFill(5000, 10000), 0.5);
  assert.equal(saturationExposureMs(10000, 5000), 2);
  assert.equal(saturationExposureMs(10000, 0), Infinity);
});

test('noise budget and dynamic range', () => {
  const shotOnly = noiseBudget(100, 0, 0);
  assert.ok(Math.abs(shotOnly.snr - 10) < 1e-12);
  const withRead = noiseBudget(100, 5, 0);
  assert.ok(Math.abs(withRead.total - Math.sqrt(125)) < 1e-12);
  assert.ok(Math.abs(withRead.snrDb - 20 * Math.log10(100 / Math.sqrt(125))) < 1e-12);
  const dr = dynamicRangeDb(20000, 5);
  assert.ok(Math.abs(dr - 72.0412) < 0.001);
  assert.ok(Math.abs(dynamicRangeBits(dr) - dr / 6.0206) < 1e-3);
  assert.equal(dynamicRangeDb(20000, 0), Infinity);
});

test('photometry: photopic V and monochromatic conversions', () => {
  assert.ok(photopicV(555) > 0.99 && photopicV(555) <= 1);
  assert.equal(photopicV(300), 0);
  assert.equal(photopicV(900), 0);
  assert.ok(photopicV(510) > photopicV(620), 'green is brighter than red per watt');
  assert.ok(Math.abs(luminousEfficacy(555) - 683 * photopicV(555)) < 1e-12);
  const irr = luxToIrradiance(679.5, 555);
  assert.ok(Math.abs(irr - 679.5 / (683 * photopicV(555))) < 1e-12);
  assert.ok(Math.abs(wattToLumens(2, 555) - 2 * 683 * photopicV(555)) < 1e-12);
  assert.ok(Math.abs(radianceToLuminance(3, 555) - 3 * 683 * photopicV(555)) < 1e-12);
  assert.ok(Math.abs(irradianceToLux(irr, 555) - 679.5) < 1e-9);
  assert.equal(luxToIrradiance(100, 300), Infinity);
});

test('Gaussian beam: Rayleigh range, expansion and divergence', () => {
  const zR = rayleighRangeM(1, 1.06);
  assert.ok(Math.abs(zR - (Math.PI * 1e-6) / 1.06e-6) < 1e-12);
  assert.ok(Math.abs(beamRadiusMm(1, zR, zR) - Math.SQRT2) < 1e-12);
  assert.equal(beamRadiusMm(1, 0, zR), 1);
  const div = divergenceMrad(1, 1.06);
  assert.ok(Math.abs(div - (1.06e-6 / (Math.PI * 1e-3)) * 1000) < 1e-12);
  assert.ok(peakIntensity(1, 1) > 0);
  assert.ok(focusedWaistMm(5, 35, 1.06) > 0);
  assert.ok(focusedWaistMm(5, 35, 1.06) < 5, 'focusing shrinks the waist');
  assert.ok(Math.abs(focusedWaistMm(1, 35, 10) - 0.111) < 0.005, 'focused waist in mm, got ' + focusedWaistMm(1, 35, 10));
});

test('link-budget variants: averaging, PRF and average power', () => {
  assert.equal(averagedSnr(10, 100), 100);
  assert.equal(averagedSnr(10, 1), 10);
  assert.ok(Math.abs(unambiguousRangeKm(10000) - 14.9896) < 0.001);
  assert.equal(unambiguousRangeKm(0), Infinity);
  assert.ok(Math.abs(averagePowerW(1000, 100, 1000) - 0.1) < 1e-12);
});

test('tool settings store: parse, merge and apply', () => {
  assert.deepEqual(parseStore(null), {});
  assert.deepEqual(parseStore('not json'), {});
  assert.deepEqual(parseStore('[1,2]'), {});
  assert.deepEqual(parseStore('{"mtf":{"a":"1"}}'), { mtf: { a: '1' } });
  const store = mergeToolSettings({ mtf: { a: '1' } }, 'mtf', { b: '2' });
  assert.deepEqual(store.mtf, { a: '1', b: '2' });
  assert.deepEqual(settingsFor(store, 'mtf'), { a: '1', b: '2' });
  assert.deepEqual(settingsFor(store, 'missing'), {});
});

test('tool settings URL: read ids and merge without dropping parameters', () => {
  const search = '?res=640x480&pitch=12&mtf-fnumber=4&mtf-fill=0.8';
  assert.deepEqual(toolValuesFromSearch(search, ['mtf-fnumber', 'mtf-fill', 'mtf-blur']), { 'mtf-fnumber': '4', 'mtf-fill': '0.8' });
  assert.deepEqual(toolValuesFromSearch('', ['mtf-fnumber']), {});
  const merged = mergeSearch(search, { 'mtf-fnumber': '5.6', 'mtf-blur': '0.2' });
  const q = new URLSearchParams(merged);
  assert.equal(q.get('res'), '640x480');
  assert.equal(q.get('pitch'), '12');
  assert.equal(q.get('mtf-fnumber'), '5.6');
  assert.equal(q.get('mtf-blur'), '0.2');
  assert.equal(q.get('mtf-fill'), '0.8', 'untouched params survive');
  const removed = new URLSearchParams(mergeSearch(search, { 'mtf-fill': '' }));
  assert.equal(removed.get('mtf-fill'), null, 'empty values are removed');
  assert.equal(mergeSearch('', {}), '');
});

test('system config normalisation and URL round-trip', () => {
  const s = normalizeSystem({ width: '1280', height: '720.4', pitch: '10', focal: '50', wavelength: '4', range: '2.5' });
  assert.deepEqual(s, { width: 1280, height: 720, pitch: 10, focal: 50, wavelength: 4, range: 2.5 });
  assert.deepEqual(normalizeSystem({ width: -5, pitch: 'abc' }), SYSTEM_DEFAULTS);
  const search = systemToSearch(s);
  assert.deepEqual(systemFromSearch(search), s);
  assert.equal(systemFromSearch('?res=640x480&wl=8').wavelength, 8);
  const merged = systemToSearch(s, '?mtf-fnumber=4');
  assert.deepEqual(systemFromSearch(merged), s);
  assert.equal(new URLSearchParams(merged).get('mtf-fnumber'), '4', 'tool params survive a System write');
});

test('time to fill a 1 TB drive', () => {
  // 800 Mbps = 100 MB/s = 360 GB/h, so 1 TB takes 1000/360 hours.
  assert.ok(Math.abs(hoursToFillTb(800) - 1000 / 360) < 1e-12);
  assert.equal(hoursToFillTb(0), Infinity);
});

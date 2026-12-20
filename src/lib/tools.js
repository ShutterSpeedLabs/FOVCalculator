/* ============================================================
   FOVLab tool math — pure functions shared by the tool pages
   MTF budget · atmosphere · link budget · data rate · motion
   ============================================================ */

/* ---------------- Lens & imaging equation ---------------- */
/** Thin-lens image distance (mm) for focal length f (mm) and object distance s (mm). */
export function imageDistance(fMm, sMm) {
  if (!(fMm > 0) || !(sMm > fMm)) return Infinity;
  return (fMm * sMm) / (sMm - fMm);
}

/** Transverse magnification for focal length f and object distance s (both mm). */
export function magnification(fMm, sMm) {
  if (!(sMm > fMm)) return Infinity;
  return fMm / (sMm - fMm);
}

/** Object distance (mm) that gives a magnification m. */
export function objectDistanceForMagnification(fMm, m) {
  if (!(fMm > 0) || !(m > 0)) return Infinity;
  return fMm * (1 + 1 / m);
}

/** Image distance (mm) for a magnification m. */
export function imageDistanceForMagnification(fMm, m) {
  return fMm * (1 + m);
}

/** Newtonian form: image height (mm) from magnification and object height (mm). */
export function imageHeight(m, objectHeightMm) {
  return m * objectHeightMm;
}

/* ---------------- Stops, pupils & f-number ---------------- */
/** Entrance pupil diameter (mm) = focal length / f-number. */
export function entrancePupilMm(focalMm, fNumber) {
  return fNumber > 0 ? focalMm / fNumber : Infinity;
}

/** Working f-number for magnification m: N_w = N (1 + m). */
export function workingFNumber(fNumber, m = 0) {
  return fNumber * (1 + m);
}

/** Exact numerical aperture from working f-number (n = 1). */
export function numericalAperture(fNumber, m = 0) {
  const nw = workingFNumber(fNumber, m);
  return nw > 0 ? Math.sin(Math.atan(1 / (2 * nw))) : 0;
}

/** Paraxial approximation NA ≈ 1 / (2·N_w). */
export function paraxialNA(fNumber, m = 0) {
  const nw = workingFNumber(fNumber, m);
  return nw > 0 ? 1 / (2 * nw) : 0;
}

/** f-number from numerical aperture (object space, n = 1); exact inverse of numericalAperture. */
export function fNumberFromNA(na, m = 0) {
  if (!(na > 0 && na <= 1)) return Infinity;
  const working = Math.sqrt(1 / (na * na) - 1) / 2;
  return working / (1 + m);
}

/** Relative irradiance of one f-number compared to a reference. */
export function relativeIrradiance(fNumber, referenceFNumber) {
  return fNumber > 0 ? (referenceFNumber / fNumber) ** 2 : 0;
}

/* ---------------- Étendue & optical invariant ---------------- */
/** Projected solid angle of a cone with half-angle u (rad): π·sin²u. */
export function coneSolidAngle(uRad) {
  const s = Math.sin(Math.min(Math.abs(uRad), Math.PI / 2));
  return Math.PI * s * s;
}

/** Étendue (mm²·sr) of an area filling a cone of half-angle u. */
export function etendue(areaMm2, uRad) {
  return areaMm2 * coneSolidAngle(uRad);
}

/** Half-angle of the cone accepted by a lens of working f-number N_w. */
export function coneHalfAngle(fNumber, m = 0) {
  const nw = workingFNumber(fNumber, m);
  return nw > 0 ? Math.atan(1 / (2 * nw)) : 0;
}

/** Lagrange (optical) invariant n·y·u for a marginal ray. */
export function lagrangeInvariant(n, yMm, uRad) {
  return n * yMm * uRad;
}

/** Coupling efficiency when an étendue source meets a receiver: min(1, E_src / E_rx). */
export function etendueCoupling(sourceEtendue, receiverEtendue) {
  if (!(receiverEtendue > 0)) return 0;
  return Math.min(1, sourceEtendue / receiverEtendue);
}

/* ---------------- Diffraction & resolution ---------------- */
/** Airy disk diameter to the first zero (µm): 2.44·λ·f/#. */
export function airyDiameterUm(wavelengthUm, fNumber) {
  return 2.44 * wavelengthUm * fNumber;
}

/** Airy radius (µm): 1.22·λ·f/#. */
export function airyRadiusUm(wavelengthUm, fNumber) {
  return 1.22 * wavelengthUm * fNumber;
}

/** Rayleigh angular resolution (µrad): 1.22·λ/D. */
export function rayleighUrad(wavelengthUm, apertureMm) {
  if (!(apertureMm > 0)) return Infinity;
  return (1.22 * wavelengthUm * 1e-3 * 1e6) / apertureMm;
}

/** Dawes empirical limit (arcsec): 116 / D(mm). */
export function dawesArcsec(apertureMm) {
  return apertureMm > 0 ? 116 / apertureMm : Infinity;
}

/** Diffraction cut-off spatial frequency (cycles/mm): 1 / λ(mm). */
export function cutoffCyclesPerMm(wavelengthUm) {
  return wavelengthUm > 0 ? 1000 / wavelengthUm : Infinity;
}

/** Detector pixels across the Airy diameter. */
export function pixelsPerAiry(pitchUm, wavelengthUm, fNumber) {
  return pitchUm > 0 ? airyDiameterUm(wavelengthUm, fNumber) / pitchUm : Infinity;
}

/* ---------------- Depth of field & focus ---------------- */
/** Hyperfocal distance (mm): f²/(N·c) + f, all lengths in mm. */
export function hyperfocalMm(focalMm, fNumber, cocMm) {
  if (!(fNumber > 0) || !(cocMm > 0)) return Infinity;
  return (focalMm * focalMm) / (fNumber * cocMm) + focalMm;
}

/** Near and far focus limits (m) for a focus distance (m) and CoC (µm). */
export function depthOfField(focalMm, fNumber, focusM, cocUm) {
  const cocMm = cocUm / 1000;
  const H = hyperfocalMm(focalMm, fNumber, cocMm);
  const s = focusM * 1000;
  if (!(s > 0) || !isFinite(H)) return { nearM: 0, farM: Infinity, totalM: Infinity, hyperfocalM: H / 1000 };
  const near = (s * (H - focalMm)) / (H + s - 2 * focalMm);
  const far = s < H ? (s * (H - focalMm)) / (H - s) : Infinity;
  return {
    nearM: near / 1000,
    farM: far / 1000,
    totalM: isFinite(far) ? (far - near) / 1000 : Infinity,
    hyperfocalM: H / 1000,
  };
}

/** Diffraction-limited blur spot (µm), a practical floor for the CoC. */
export function diffractionCocUm(wavelengthUm, fNumber) {
  return airyDiameterUm(wavelengthUm, fNumber);
}

/* ---------------- Sensor format & coverage ---------------- */
/** Physical sensor size (mm) from resolution and pitch (µm). */
export function sensorSizeMm(width, height, pitchUm) {
  const w = (width * pitchUm) / 1000;
  const h = (height * pitchUm) / 1000;
  return { widthMm: w, heightMm: h, diagonalMm: Math.hypot(w, h), areaMm2: w * h };
}

/** Fraction of the sensor diagonal a lens image circle covers (1 = full). */
export function imageCircleCoverage(imageCircleMm, diagonalMm) {
  if (!(diagonalMm > 0)) return 0;
  return Math.min(1, imageCircleMm / diagonalMm);
}

/** Megapixels and aspect ratio. */
export function sensorSummary(width, height) {
  const mp = (width * height) / 1e6;
  const r = height > 0 ? width / height : 0;
  return { megapixels: mp, aspect: r, aspectLabel: r > 0 ? reduceAspect(r) : '—' };
}

function reduceAspect(r) {
  const common = [[1, 1, '1:1'], [5, 4, '5:4'], [4, 3, '4:3'], [3, 2, '3:2'], [16, 10, '16:10'], [16, 9, '16:9'], [2, 1, '2:1'], [21, 9, '21:9']];
  let best = common[0];
  for (const entry of common) if (Math.abs(entry[0] / entry[1] - r) < Math.abs(best[0] / best[1] - r)) best = entry;
  return best[2];
}

/* ---------------- MTF budget ---------------- */
/** Incoherent diffraction cut-off of a circular aperture, cycles/mrad. */
export function diffractionCutoff(focalMm, fNumber, wavelengthUm) {
  if (!(focalMm > 0 && fNumber > 0 && wavelengthUm > 0)) return 0;
  const diameterMm = focalMm / fNumber;
  const lambdaMm = wavelengthUm / 1000;
  return diameterMm / lambdaMm / 1000;
}

export function diffractionMtf(nu, cutoff) {
  if (!(cutoff > 0) || nu >= cutoff) return nu === 0 ? 1 : 0;
  const v = Math.max(0, nu / cutoff);
  return (2 / Math.PI) * (Math.acos(v) - v * Math.sqrt(1 - v * v));
}

export function detectorMtf(nu, ifovMrad, fillFactor = 1) {
  const x = Math.PI * nu * ifovMrad * fillFactor;
  return x === 0 ? 1 : Math.abs(Math.sin(x) / x);
}

export function motionMtf(nu, blurMrad) {
  const x = Math.PI * nu * blurMrad;
  return x === 0 ? 1 : Math.abs(Math.sin(x) / x);
}

/** Component and total MTF at a spatial frequency ν (cycles/mrad). */
export function mtfBudget(config, nu) {
  const cutoff = diffractionCutoff(config.focalMm, config.fNumber, config.wavelengthUm);
  const diffraction = diffractionMtf(nu, cutoff);
  const detector = detectorMtf(nu, config.ifovMrad, config.fillFactor ?? 1);
  const motion = motionMtf(nu, config.blurMrad ?? 0);
  return { nu, cutoff, diffraction, detector, motion, total: diffraction * detector * motion };
}

/** Frequency where the total MTF crosses `level` (default 0.5). */
export function mtfCrossing(config, level = 0.5) {
  const cutoff = diffractionCutoff(config.focalMm, config.fNumber, config.wavelengthUm);
  if (cutoff <= 0) return 0;
  let lo = 0;
  let hi = cutoff;
  if (mtfBudget(config, lo).total <= level) return 0;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (mtfBudget(config, mid).total > level) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Sample the total MTF for plotting. */
export function mtfCurve(config, samples = 60) {
  const cutoff = diffractionCutoff(config.focalMm, config.fNumber, config.wavelengthUm);
  const points = [];
  for (let i = 0; i <= samples; i++) {
    const nu = (cutoff * i) / samples;
    points.push(mtfBudget(config, nu));
  }
  return points;
}

/* ---------------- Atmosphere (Koschmieder) ---------------- */
export function extinctionFromVisibility(visibilityKm) {
  return visibilityKm > 0 ? 3.912 / visibilityKm : Infinity;
}

export function transmission(sigmaPerKm, rangeKm) {
  return Math.exp(-sigmaPerKm * rangeKm);
}

export function rangeForTransmission(sigmaPerKm, targetTau) {
  if (!(sigmaPerKm > 0)) return Infinity;
  return -Math.log(targetTau) / sigmaPerKm;
}

export function attenuationDb(tau) {
  return tau > 0 ? -10 * Math.log10(tau) : Infinity;
}

/* ---------------- Data rate & storage ---------------- */
export function dataRate({ width, height, bitDepth, fps, compression = 1, overhead = 0 }) {
  const pixels = width * height;
  const rawBitsPerFrame = pixels * bitDepth;
  const bitsPerFrame = (rawBitsPerFrame / Math.max(compression, 1e-9)) * (1 + overhead);
  const payloadMbps = (bitsPerFrame * fps) / 1e6;
  return {
    megapixels: pixels / 1e6,
    rawBitsPerFrame,
    bitsPerFrame,
    bytesPerFrame: bitsPerFrame / 8,
    rawMbps: (rawBitsPerFrame * fps) / 1e6,
    payloadMbps,
    payloadMBps: payloadMbps / 8,
    compressionRatio: compression,
  };
}

export function storageGb(mbps, seconds) {
  return ((mbps * 1e6) / 8 * seconds) / 1e9;
}

/* ---------------- Motion blur ---------------- */
export function motionBlur({ rateDegPerSec, exposureMs, ifovMrad }) {
  const rateMradPerSec = rateDegPerSec * (Math.PI / 180) * 1000;
  const angleMrad = rateMradPerSec * (exposureMs / 1000);
  const pixels = ifovMrad > 0 ? angleMrad / ifovMrad : Infinity;
  return {
    rateMradPerSec,
    angleMrad,
    angleUrad: angleMrad * 1000,
    pixels,
    maxExposureMs: rateMradPerSec > 0 ? (ifovMrad / rateMradPerSec) * 1000 : Infinity,
    motionMtfAtNyquist: motionMtf(1 / (2 * ifovMrad), angleMrad),
  };
}

/* ---------------- Laser / LiDAR link budget ---------------- */
const PLANCK_H = 6.62607015e-34;
const C = 299792458;

export function linkBudget({ powerW, divergenceMrad, rangeKm, targetSizeM, reflectivity, apertureMm, transmission: tau = 0.8, wavelengthUm, qe = 0.7, pulseNs = 100, readNoise = 50, darkCurrent = 0 }) {
  const rangeM = rangeKm * 1000;
  const spotM = divergenceMrad * rangeKm; // mrad × km = m
  const spotArea = Math.PI * (spotM / 2) ** 2;
  const targetArea = targetSizeM * targetSizeM; // square target
  const fill = spotArea > 0 ? Math.min(1, targetArea / spotArea) : 1;
  const receiverArea = Math.PI * (apertureMm / 2000) ** 2; // m²
  const receivedW = (powerW * reflectivity * receiverArea * tau ** 2 * fill) / (Math.PI * rangeM ** 2);
  const photonEnergy = (PLANCK_H * C) / (wavelengthUm * 1e-6);
  const pulseS = pulseNs * 1e-9;
  const photons = receivedW > 0 ? (receivedW * pulseS) / photonEnergy : 0;
  const signalElectrons = photons * qe;
  const darkElectrons = darkCurrent * pulseS;
  const noiseElectrons = Math.sqrt(signalElectrons + darkElectrons + readNoise ** 2);
  const snr = noiseElectrons > 0 ? signalElectrons / noiseElectrons : 0;
  return {
    spotM,
    fill,
    receiverArea,
    receivedW,
    photons,
    signalElectrons,
    noiseElectrons,
    snr,
    snrDb: snr > 0 ? 20 * Math.log10(snr) : -Infinity,
    targetResolved: fill >= 1,
  };
}

/** Maximum range where SNR reaches the threshold (bisection). */
export function linkBudgetMaxRange(input, thresholdSnr = 10) {
  const snrAt = (rangeKm) => linkBudget({ ...input, rangeKm }).snr;
  if (snrAt(0.001) < thresholdSnr) return 0;
  let hi = 0.01;
  while (snrAt(hi) > thresholdSnr && hi < 1000) hi *= 1.6;
  if (hi >= 1000) return Infinity;
  let lo = 0;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (snrAt(mid) > thresholdSnr) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

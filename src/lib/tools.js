/* ============================================================
   FOVLab tool math — pure functions shared by the tool pages
   MTF budget · atmosphere · link budget · data rate · motion
   ============================================================ */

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

/* ============================================================
   Extra tool math — aperture optimisation, rolling shutter,
   quantisation, binning, CRA, TTP, thermal contrast, turbulence,
   spectral bands, laser safety, LiDAR density, Strehl ratio,
   stereo depth, SWaP budget, slanted edge and projected area.
   Pure functions; stated models are approximations (see page notes).
   ============================================================ */
import { airyDiameterUm, depthOfField } from './tools.js';

const SB = 5.670374419e-8;

/* ---------------- Optimal aperture ---------------- */
/** f-number where the Airy diameter equals one pixel pitch. */
export function pixelMatchedFNumber(pitchUm, wavelengthUm) {
  return wavelengthUm > 0 ? pitchUm / (2.44 * wavelengthUm) : Infinity;
}

/** Scan standard f-numbers: Airy size, DoF at focus, and a recommendation —
 *  the largest f-number whose Airy disk is still no larger than ~1 px
 *  (closest to the pixel-matched aperture), else the widest available. */
export function optimalAperture({ pitchUm, wavelengthUm, focalMm, focusM }) {
  const series = [0.7, 1, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
  const rows = series.map((fNumber) => {
    const airy = airyDiameterUm(wavelengthUm, fNumber);
    const dof = depthOfField(focalMm, fNumber, focusM, pitchUm);
    return { fNumber, airyUm: airy, pixelsPerAiry: pitchUm > 0 ? airy / pitchUm : Infinity, totalDofM: dof.totalM };
  });
  const fitting = rows.filter((r) => r.airyUm <= pitchUm);
  const recommended = fitting.length ? fitting[fitting.length - 1] : rows[0];
  return { rows, recommended, pixelMatched: pixelMatchedFNumber(pitchUm, wavelengthUm) };
}

/* ---------------- Rolling shutter ---------------- */
/** Skew between the first and last row for a panning rate. */
export function rollingShutter({ readoutMs, rateDegPerSec, exposureMs = 0, ifovMrad }) {
  const rateMradPerSec = rateDegPerSec * (Math.PI / 180) * 1000;
  const skewMrad = (rateMradPerSec * readoutMs) / 1000;
  const exposureMrad = (rateMradPerSec * exposureMs) / 1000;
  return {
    rateMradPerSec,
    skewMrad,
    skewPx: ifovMrad > 0 ? skewMrad / ifovMrad : Infinity,
    exposurePx: ifovMrad > 0 ? exposureMrad / ifovMrad : Infinity,
    maxRateFor1Px: readoutMs > 0 && ifovMrad > 0 ? ((ifovMrad / (readoutMs / 1000)) * 180) / (1000 * Math.PI) : Infinity,
  };
}

/* ---------------- Bit depth & quantisation ---------------- */
/** ADC quantisation for a full well: step, quantisation noise, SNR and
 *  the read+quantisation noise floor expressed in effective bits. */
export function quantization({ bits, fullWell, readNoise }) {
  const levels = 2 ** bits;
  const step = fullWell > 0 ? fullWell / levels : Infinity;
  const quantNoise = step / Math.sqrt(12);
  const floor = Math.hypot(readNoise, quantNoise);
  return {
    levels,
    stepElectrons: step,
    quantNoiseElectrons: quantNoise,
    snrDb: 6.0206 * bits + 1.7609,
    noiseFloorElectrons: floor,
    effectiveBits: floor > 0 && fullWell > 0 ? Math.log2(fullWell / floor) : Infinity,
  };
}

/* ---------------- Pixel binning ---------------- */
export function binning({ width, height, pitchUm, focalMm, mode, bitDepth, fps }) {
  const m = Math.max(1, Math.round(mode));
  const effWidth = Math.ceil(width / m);
  const effHeight = Math.ceil(height / m);
  const effPitch = pitchUm * m;
  const ifovMrad = focalMm > 0 ? (effPitch / 1000 / focalMm) * 1000 : Infinity;
  return {
    mode: m,
    effWidth,
    effHeight,
    megapixels: (effWidth * effHeight) / 1e6,
    effPitchUm: effPitch,
    ifovMrad,
    nyquistCyMrad: ifovMrad > 0 ? 1 / (2 * ifovMrad) : Infinity,
    rawMbps: (effWidth * effHeight * bitDepth * fps) / 1e6,
  };
}

/* ---------------- Chief-ray angle mismatch ---------------- */
export function craMismatch({ lensCraDeg, sensorCraDeg }) {
  const deltaDeg = Math.abs(lensCraDeg - sensorCraDeg);
  const deltaRad = (deltaDeg * Math.PI) / 180;
  const relativeIllumination = Math.cos(deltaRad) ** 4;
  const risk = deltaDeg < 2 ? 'low' : deltaDeg <= 5 ? 'moderate' : 'high';
  return { deltaDeg, relativeIllumination, risk };
}

/* ---------------- TTP / detection probability ---------------- */
/** R50 (km) where the target spans `lp` line pairs at the given IFOV. */
export function range50Km({ targetCdM, ifovMrad, lp }) {
  const ifovRad = ifovMrad / 1000;
  return ifovRad > 0 ? targetCdM / (2 * lp * ifovRad) / 1000 : Infinity;
}

/** Logistic probability model in log-range around R50 (illustrative TTP shape). */
export function detectionProbability({ rangeKm, targetCdM, ifovMrad, lp, steepness = 4.5 }) {
  const r50 = range50Km({ targetCdM, ifovMrad, lp });
  if (!(r50 > 0) || !(rangeKm >= 0)) return NaN;
  if (rangeKm === 0) return 1;
  return 1 / (1 + (rangeKm / r50) ** steepness);
}

/* ---------------- Thermal contrast ---------------- */
/** Apparent temperature difference including emissivity, reflected ambient
 *  radiation and atmospheric attenuation/path radiance (Stefan–Boltzmann). */
export function apparentThermalContrast({ targetK, bgK, emissivity = 1, ambientK = null, sigmaPerKm = 0, rangeKm = 0, atmK = null }) {
  const eps = Math.min(1, Math.max(0, emissivity));
  const tamb = ambientK ?? bgK;
  const tatm = atmK ?? bgK;
  const tau = Math.exp(-(sigmaPerKm || 0) * rangeKm);
  const radiance = (tgt, epsT) =>
    tau * (epsT * SB * tgt ** 4 + (1 - epsT) * SB * tamb ** 4) + (1 - tau) * SB * tatm ** 4;
  const lt = radiance(targetK, eps);
  const lb = radiance(bgK, 1);
  const brightness = (L) => (L > 0 ? (L / SB) ** 0.25 : 0);
  return {
    transmittance: tau,
    intrinsicDeltaK: targetK - bgK,
    apparentDeltaK: brightness(lt) - brightness(lb),
    targetRadiance: lt,
    backgroundRadiance: lb,
  };
}

/* ---------------- Atmospheric turbulence ---------------- */
/** Fried parameter r0 (m) for a horizontal path and the resulting seeing. */
export function friedParameter({ wavelengthUm, cn2, rangeKm }) {
  const lambdaM = wavelengthUm * 1e-6;
  const k = (2 * Math.PI) / lambdaM;
  const L = rangeKm * 1000;
  const term = 0.423 * k * k * cn2 * L;
  const r0 = term > 0 ? term ** (-3 / 5) : Infinity;
  const seeingUrad = r0 > 0 && isFinite(r0) ? (0.98 * lambdaM) / r0 * 1e6 : 0;
  return { r0M: r0, r0Cm: r0 * 100, seeingUrad };
}

/* ---------------- Spectral bands ---------------- */
export const BANDS = [
  { key: 'visible', label: 'Visible 0.4–0.7 µm', sigmaPerKm: 0.08 },
  { key: 'swir', label: 'SWIR 1–2.5 µm', sigmaPerKm: 0.12 },
  { key: 'mwir', label: 'MWIR 3–5 µm', sigmaPerKm: 0.2 },
  { key: 'lwir', label: 'LWIR 8–12 µm', sigmaPerKm: 0.18 },
];

export function spectralTransmission(sigmaPerKm, rangeKm, humidityScale = 1) {
  return Math.exp(-sigmaPerKm * humidityScale * rangeKm);
}

/* ---------------- Laser safety (simplified estimate) ---------------- */
/** On-axis irradiance (mW/cm²) in the beam spot, and the range at which it
 *  falls to a user-supplied MPE (NOHD). Illustrative only — not for compliance. */
export function laserIrradiance({ powerW, divergenceMrad, rangeKm, transmission = 1, mpeMwCm2 = 1 }) {
  const spotM = divergenceMrad * rangeKm;
  const spotAreaM2 = Math.PI * (spotM / 2) ** 2;
  const irradianceMwCm2 = spotAreaM2 > 0 ? (powerW * transmission / spotAreaM2) * 0.1 : Infinity;
  const divRad = divergenceMrad / 1000;
  const mpeWm2 = mpeMwCm2 * 10;
  const nohdKm = divRad > 0 && mpeWm2 > 0
    ? Math.sqrt((powerW * transmission) / (Math.PI * (divRad / 2) ** 2 * mpeWm2)) / 1000
    : Infinity;
  return { spotM, irradianceMwCm2, ratioToMpe: mpeMwCm2 > 0 ? irradianceMwCm2 / mpeMwCm2 : Infinity, nohdKm };
}

/* ---------------- LiDAR point density ---------------- */
export function lidarPointDensity({ prfHz, scanHz, channels, verticalFovMrad, rangeKm }) {
  const pulsesPerRev = scanHz > 0 ? prfHz / scanHz : Infinity;
  const azStepRad = pulsesPerRev > 0 && isFinite(pulsesPerRev) ? (2 * Math.PI) / pulsesPerRev : 0;
  const rangeM = rangeKm * 1000;
  const spacingH = rangeM * azStepRad;
  const spacingV = channels > 0 ? (rangeM * (verticalFovMrad / 1000)) / channels : Infinity;
  return {
    pulsesPerRev,
    azStepMrad: azStepRad * 1000,
    spacingHM: spacingH,
    spacingVM: spacingV,
    pointsPerM2: spacingH > 0 && spacingV > 0 ? 1 / (spacingH * spacingV) : Infinity,
  };
}

/* ---------------- Strehl ratio ---------------- */
/** Maréchal approximation: Strehl = exp(−(2πσ)²), σ in waves RMS. */
export function strehlFromRms(sigmaWaves) {
  if (!(sigmaWaves >= 0)) return NaN;
  return Math.exp(-((2 * Math.PI * sigmaWaves) ** 2));
}

/* ---------------- Stereo depth ---------------- */
export function stereoDepth({ baselineM, focalMm, pitchUm, rangeM, disparityAccuracyPx }) {
  const baselineMm = baselineM * 1000;
  const rangeMm = rangeM * 1000;
  const disparityMm = rangeMm > 0 ? (focalMm * baselineMm) / rangeMm : Infinity;
  const deltaMm = disparityAccuracyPx * (pitchUm / 1000);
  const errorMm = baselineMm > 0 && focalMm > 0 ? (rangeMm ** 2 / (focalMm * baselineMm)) * deltaMm : Infinity;
  return {
    disparityMm,
    disparityPx: pitchUm > 0 ? disparityMm / (pitchUm / 1000) : Infinity,
    errorM: errorMm / 1000,
    relativeError: rangeM > 0 ? errorMm / rangeMm : NaN,
  };
}

/* ---------------- SWaP-C power budget ---------------- */
export function swapBudget({ sensorW = 0, processorW = 0, transmitterW = 0, duty = 1, coolingHeatW = 0, cop = 3, miscW = 0, batteryWh = 0 }) {
  const txAvg = transmitterW * Math.min(1, Math.max(0, duty));
  const coolingElectric = cop > 0 ? coolingHeatW / cop : 0;
  const totalW = sensorW + processorW + txAvg + coolingElectric + miscW;
  return {
    transmitterAvgW: txAvg,
    coolingElectricW: coolingElectric,
    totalW,
    heatW: totalW - txAvg,
    batteryHours: totalW > 0 ? batteryWh / totalW : Infinity,
  };
}

/* ---------------- Slanted edge ---------------- */
/** Abramowitz–Stegun erf approximation (|ε| ≤ 1.5e-7). */
export function erfApprox(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return sign * (1 - poly * Math.exp(-ax * ax));
}

export function slantedEdge({ angleDeg, sigmaPx = 1, pitchUm = 12 }) {
  const theta = (angleDeg * Math.PI) / 180;
  const s = Math.sin(theta);
  return {
    oversampling: s > 0 ? 1 / s : Infinity,
    sampleSpacingPx: s,
    sampleSpacingUm: pitchUm * s,
    nyquistGain: s > 0 ? 1 / s : Infinity,
    sigmaPx,
  };
}

export function edgeSampleIntensity(distancePx, sigmaPx) {
  if (!(sigmaPx > 0)) return distancePx >= 0 ? 1 : 0;
  return 0.5 * (1 + erfApprox(distancePx / (sigmaPx * Math.SQRT2)));
}

/* ---------------- Projected area (box model) ---------------- */
export function projectedAreaBox({ lengthM, widthM, heightM, azimuthDeg, elevationDeg }) {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const vx = Math.cos(el) * Math.cos(az);
  const vy = Math.cos(el) * Math.sin(az);
  const vz = Math.sin(el);
  const front = widthM * heightM;
  const side = lengthM * heightM;
  const top = lengthM * widthM;
  const area = front * Math.abs(vx) + side * Math.abs(vy) + top * Math.abs(vz);
  const maxArea = Math.sqrt(front ** 2 + side ** 2 + top ** 2);
  return {
    areaM2: area,
    effectiveCdM: Math.sqrt(Math.max(0, area)),
    fractionOfMax: maxArea > 0 ? area / maxArea : 0,
    maxAreaM2: maxArea,
  };
}

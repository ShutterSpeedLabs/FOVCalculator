/* ============================================================
   FOVLab tool math — pure functions shared by the tool pages
   MTF budget · atmosphere · link budget · data rate · motion
   ============================================================ */

/* ---------------- Physical constants ---------------- */
const PLANCK_H = 6.62607015e-34;
const C = 299792458;
const KB = 1.380649e-23;
const SIGMA_SB = 5.670374419e-8;

/* ---------------- Blackbody & band radiance ---------------- */
/** Wien peak wavelength (µm) for a blackbody at T (K). */
export function wienPeakUm(T) {
  return T > 0 ? 2897.771955 / T : Infinity;
}

/** Planck spectral radiance, W/(m²·sr·µm). */
export function planckSpectralRadiance(T, wavelengthUm) {
  if (!(T > 0) || !(wavelengthUm > 0)) return 0;
  const l = wavelengthUm * 1e-6; // m
  const x = (PLANCK_H * C) / (l * KB * T);
  if (x > 700) return 0;
  const L = (2 * PLANCK_H * C * C) / (l ** 5 * (Math.exp(x) - 1)); // W/(m²·sr·m)
  return L * 1e-6; // per µm
}

/** Band radiance W/(m²·sr) between two wavelengths (µm), Simpson integration. */
export function bandRadiance(T, l1Um, l2Um, steps = 200) {
  const lo = Math.min(l1Um, l2Um);
  const hi = Math.max(l1Um, l2Um);
  if (!(T > 0) || !(hi > lo) || !(lo > 0)) return 0;
  const n = steps % 2 === 0 ? steps : steps + 1;
  const h = (hi - lo) / n;
  let sum = planckSpectralRadiance(T, lo) + planckSpectralRadiance(T, hi);
  for (let i = 1; i < n; i++) sum += planckSpectralRadiance(T, lo + i * h) * (i % 2 ? 4 : 2);
  return (sum * h) / 3;
}

/** Lambertian exitance W/m² of the band. */
export function bandExitance(T, l1Um, l2Um, steps = 200) {
  return Math.PI * bandRadiance(T, l1Um, l2Um, steps);
}

/** Fraction of the total blackbody exitance (σT⁴) inside the band. */
export function bandFraction(T, l1Um, l2Um, steps = 200) {
  if (!(T > 0)) return 0;
  return bandExitance(T, l1Um, l2Um, steps) / (SIGMA_SB * T ** 4);
}

/** Total blackbody exitance W/m² (Stefan–Boltzmann). */
export function totalExitance(T) {
  return T > 0 ? SIGMA_SB * T ** 4 : 0;
}

/* ---------------- Radiometric chain ---------------- */
/** Photon energy (J) at a wavelength (µm). */
export function photonEnergyJ(wavelengthUm) {
  return wavelengthUm > 0 ? (PLANCK_H * C) / (wavelengthUm * 1e-6) : Infinity;
}

/** Image irradiance W/m² from scene radiance W/(m²·sr): π·L·τ / (4·N_w²). */
export function imageIrradiance(radiance, fNumber, m = 0, transmission = 1) {
  const nw = fNumber * (1 + m);
  return nw > 0 ? (Math.PI * radiance * transmission) / (4 * nw * nw) : 0;
}

/** Photon flux per unit area, photons/(s·m²). */
export function photonFluxPerArea(irradiance, wavelengthUm) {
  const e = photonEnergyJ(wavelengthUm);
  return e > 0 ? irradiance / e : 0;
}

/** The chain radiance → irradiance → photons → electrons for one pixel. */
export function radiometricChain({ radiance, fNumber, m = 0, transmission = 1, pitchUm, exposureMs, qe = 1, wavelengthUm }) {
  const irradiance = imageIrradiance(radiance, fNumber, m, transmission);
  const photonFlux = photonFluxPerArea(irradiance, wavelengthUm);
  const pixelArea = (pitchUm * 1e-6) ** 2;
  const photons = photonFlux * pixelArea * (exposureMs / 1000);
  const electrons = photons * qe;
  return { irradiance, photonFlux, pixelArea, photons, electrons, photonEnergy: photonEnergyJ(wavelengthUm) };
}

/** Fraction of the full well used: e / full-well. */
export function wellFill(electrons, fullWell) {
  return fullWell > 0 ? electrons / fullWell : Infinity;
}

/** Exposure (ms) that just fills the well at a given electron rate (e⁻/ms). */
export function saturationExposureMs(fullWell, electronRatePerMs) {
  return electronRatePerMs > 0 ? fullWell / electronRatePerMs : Infinity;
}

/* ---------------- Exposure, SNR & dynamic range ---------------- */
/** Shot/dark/read noise budget for a signal (e⁻). */
export function noiseBudget(signal, readNoise, darkElectrons = 0) {
  const s = Math.max(0, signal);
  const shot = Math.sqrt(s);
  const dark = Math.sqrt(Math.max(0, darkElectrons));
  const read = Math.max(0, readNoise);
  const total = Math.hypot(shot, dark, read);
  const snr = total > 0 ? s / total : Infinity;
  return { shot, dark, read, total, snr, snrDb: Number.isFinite(snr) && snr > 0 ? 20 * Math.log10(snr) : Infinity };
}

/** Dynamic range in dB from full well and read noise. */
export function dynamicRangeDb(fullWell, readNoise) {
  return readNoise > 0 && fullWell > 0 ? 20 * Math.log10(fullWell / readNoise) : Infinity;
}

/** Dynamic range expressed in bits (stops). */
export function dynamicRangeBits(drDb) {
  return drDb / (20 * Math.log10(2));
}

/* ---------------- Photometry ↔ radiometry ---------------- */
/** CIE 1924 photopic luminosity V(λ) at 10 nm steps, 380–780 nm. */
const PHOTOPIC_V = [
  0.00004, 0.00012, 0.0004, 0.0012, 0.004, 0.0116, 0.023, 0.038, 0.06, 0.091,
  0.139, 0.208, 0.323, 0.503, 0.71, 0.862, 0.954, 0.995, 0.995, 0.952,
  0.87, 0.757, 0.631, 0.503, 0.381, 0.265, 0.175, 0.107, 0.061, 0.032,
  0.017, 0.0082, 0.0041, 0.0021, 0.00105, 0.00052, 0.00025, 0.00012, 0.00006, 0.00003, 0.000015,
];

/** Photopic luminosity function V(λ), λ in nm, linearly interpolated. */
export function photopicV(lambdaNm) {
  const lo = 380;
  const hi = 780;
  if (!(lambdaNm >= lo) || lambdaNm > hi) return 0;
  const x = (lambdaNm - lo) / 10;
  const i = Math.floor(x);
  const t = x - i;
  const a = PHOTOPIC_V[Math.min(i, PHOTOPIC_V.length - 1)];
  const b = PHOTOPIC_V[Math.min(i + 1, PHOTOPIC_V.length - 1)];
  return a + (b - a) * t;
}

/** Luminous efficacy of monochromatic radiation (lm/W): 683·V(λ). */
export function luminousEfficacy(lambdaNm) {
  return 683 * photopicV(lambdaNm);
}

/** Illuminance (lux) → irradiance (W/m²) for monochromatic light. */
export function luxToIrradiance(lux, lambdaNm) {
  const k = luminousEfficacy(lambdaNm);
  return k > 0 ? lux / k : Infinity;
}

/** Radiant flux (W) → luminous flux (lm) for monochromatic light. */
export function wattToLumens(watts, lambdaNm) {
  return watts * luminousEfficacy(lambdaNm);
}

/** Radiance (W/m²/sr) → luminance (cd/m²) for monochromatic light. */
export function radianceToLuminance(radiance, lambdaNm) {
  return radiance * luminousEfficacy(lambdaNm);
}

/** Irradiance (W/m²) → illuminance (lux) for monochromatic light. */
export function irradianceToLux(irradiance, lambdaNm) {
  return irradiance * luminousEfficacy(lambdaNm);
}

/* ---------------- Gaussian beam propagation ---------------- */
/** Rayleigh range (m) for a waist (mm) at a wavelength (µm). */
export function rayleighRangeM(waistMm, wavelengthUm) {
  const w = waistMm * 1e-3;
  const l = wavelengthUm * 1e-6;
  return l > 0 && w > 0 ? (Math.PI * w * w) / l : Infinity;
}

/** Beam radius (mm) at a distance z (m) from the waist. */
export function beamRadiusMm(waistMm, zM, zR) {
  return waistMm * Math.sqrt(1 + (zR > 0 ? (zM / zR) ** 2 : 0));
}

/** Far-field half-angle divergence (mrad). */
export function divergenceMrad(waistMm, wavelengthUm) {
  const w = waistMm * 1e-3;
  const l = wavelengthUm * 1e-6;
  return w > 0 && l > 0 ? (l / (Math.PI * w)) * 1000 : Infinity;
}

/** Peak on-axis intensity (W/m²) of a Gaussian beam carrying P watts. */
export function peakIntensity(waistMm, powerW) {
  const w = waistMm * 1e-3;
  return w > 0 ? (2 * powerW) / (Math.PI * w * w) : Infinity;
}

/** Focused waist (mm) when a lens of focal f (mm) focuses an input waist. */
export function focusedWaistMm(inputWaistMm, focalMm, wavelengthUm) {
  const zR = rayleighRangeM(inputWaistMm, wavelengthUm);
  const wLensM = beamRadiusMm(inputWaistMm, focalMm / 1000, zR) * 1e-3; // mm → m
  const l = wavelengthUm * 1e-6;
  const f = focalMm * 1e-3;
  return wLensM > 0 ? ((f * l) / (Math.PI * wLensM)) * 1000 : 0; // m → mm
}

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

/** Fraction of a uniform source's flux a receiver can accept: min(1, E_rx / E_src).
 *  Étendue is conserved, so a receiver with less étendue than the source
 *  can only collect that fraction of the light. */
export function etendueCoupling(sourceEtendue, receiverEtendue) {
  if (!(receiverEtendue > 0)) return 0;
  if (!(sourceEtendue > 0)) return 1;
  return Math.min(1, receiverEtendue / sourceEtendue);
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

/** Dawes empirical limit (arcsec): 116 / D(mm) at 550 nm, scaled with wavelength. */
export function dawesArcsec(apertureMm, wavelengthUm = 0.55) {
  return apertureMm > 0 ? (116 / apertureMm) * (wavelengthUm / 0.55) : Infinity;
}

/** Incoherent diffraction cut-off at the image plane (cycles/mm): 1 / (λ·N), λ in mm. */
export function cutoffCyclesPerMm(wavelengthUm, fNumber) {
  return wavelengthUm > 0 && fNumber > 0 ? 1000 / (wavelengthUm * fNumber) : Infinity;
}

/** Detector pixels across the Airy diameter. */
export function pixelsPerAiry(pitchUm, wavelengthUm, fNumber) {
  return pitchUm > 0 ? airyDiameterUm(wavelengthUm, fNumber) / pitchUm : Infinity;
}

/** Angular frequency (cy/mrad) → image-plane frequency (cy/mm) for focal f (mm). */
export function angleToImageFrequency(nuPerMrad, focalMm) {
  return focalMm > 0 ? (nuPerMrad * 1000) / focalMm : Infinity;
}

/** Bessel J1 (series near the axis, asymptotic far out). */
function besselJ1(x) {
  const ax = Math.abs(x);
  if (ax < 12) {
    let term = x / 2;
    let sum = term;
    for (let k = 1; k < 40; k++) {
      term *= -(x * x) / (4 * k * (k + 1));
      sum += term;
      if (Math.abs(term) < 1e-16) break;
    }
    return sum;
  }
  return Math.sqrt(2 / (Math.PI * ax)) * Math.cos(ax - (3 * Math.PI) / 4) * Math.sign(x || 1);
}

/** Normalised Airy intensity for x = π·θ·D/λ. */
export function airyIntensity(x) {
  if (x === 0) return 1;
  const v = (2 * besselJ1(x)) / x;
  return v * v;
}

let sparrowCache = null;

/** Sparrow separation in x units (2 × the first inflection of the Airy profile). */
export function sparrowX() {
  if (sparrowCache !== null) return sparrowCache;
  const second = (x) => airyIntensity(x + 1e-4) - 2 * airyIntensity(x) + airyIntensity(x - 1e-4);
  let lo = 0.2;
  let hi = 3.8;
  let prev = lo;
  for (let x = lo; x <= hi; x += 0.01) {
    if (second(prev) < 0 && second(x) >= 0) {
      lo = prev;
      hi = x;
      break;
    }
    prev = x;
  }
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (second(mid) < 0) lo = mid;
    else hi = mid;
  }
  sparrowCache = 2 * ((lo + hi) / 2);
  return sparrowCache;
}

/** Sparrow angular resolution (µrad) for a circular aperture. */
export function sparrowUrad(wavelengthUm, apertureMm) {
  if (!(apertureMm > 0)) return Infinity;
  const thetaRad = (sparrowX() * wavelengthUm * 1e-6) / (Math.PI * apertureMm * 1e-3);
  return thetaRad * 1e6;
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

/** Hours to fill a 1 TB drive at a constant payload bitrate (Mbps). */
export function hoursToFillTb(mbps) {
  const gbPerHour = storageGb(mbps, 3600);
  return gbPerHour > 0 ? 1000 / gbPerHour : Infinity;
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

/** SNR after incoherently averaging n pulses: SNR·√n. */
export function averagedSnr(snr, n) {
  return snr * Math.sqrt(Math.max(1, n));
}

/** Unambiguous range (km) for a pulse repetition frequency: c / (2·PRF). */
export function unambiguousRangeKm(prfHz) {
  return prfHz > 0 ? C / (2 * prfHz) / 1000 : Infinity;
}

/** Average optical power (W) from peak power, pulse width, PRF and waveform energy factor. */
export function averagePowerW(peakW, pulseNs, prfHz, waveformFactor = 1) {
  return peakW * pulseNs * 1e-9 * prfHz * waveformFactor;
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

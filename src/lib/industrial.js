/* ============================================================
   Industrial / machine-vision math
   FOV solving, magnification, accuracy planning, perspective
   errors, USAF 1951, telecentric range, close-up rings,
   distortion/vignetting, illumination geometry, laser
   triangulation, LED strobing, line scan and encoder sync.
   Pure functions; first-order models are stated in the pages.
   ============================================================ */

import { planckSpectralRadiance, sensorSizeMm } from './tools.js';

/* ---------------- 1. FOV solver ---------------- */
/** Object field of view from sensor geometry and working distance; also the
 *  focal length that would give a requested object width at that distance. */
export function fovSolver({ width, height, pitchUm, focalMm, workingDistanceMm, targetWidthMm = 0 }) {
  const sensorW = (width * pitchUm) / 1000;
  const sensorH = (height * pitchUm) / 1000;
  const fovW = focalMm > 0 ? (sensorW * workingDistanceMm) / focalMm : Infinity;
  const fovH = focalMm > 0 ? (sensorH * workingDistanceMm) / focalMm : Infinity;
  const mmPerPx = width > 0 ? fovW / width : Infinity;
  return {
    sensorW, sensorH, fovW, fovH,
    mmPerPx,
    focalForTarget: targetWidthMm > 0 && workingDistanceMm > 0 ? (sensorW * workingDistanceMm) / targetWidthMm : NaN,
  };
}

/* ---------------- 2. Magnification & mm/px ---------------- */
export function magnificationChain({ focalMm, objectDistanceMm, objectSizeMm, pitchUm }) {
  const m = objectDistanceMm > focalMm ? focalMm / (objectDistanceMm - focalMm) : Infinity;
  const mmPerPx = m > 0 && isFinite(m) ? pitchUm / 1000 / m : Infinity;
  return {
    magnification: m,
    imageSizeMm: isFinite(m) ? objectSizeMm * m : Infinity,
    mmPerPx,
    pxPerMm: mmPerPx > 0 ? 1 / mmPerPx : 0,
  };
}

/* ---------------- 3. Measurement accuracy planner ---------------- */
export function accuracyPlanner({ mmPerPx, subpixelPx = 0.1, edges = 1, toleranceMm = 0 }) {
  const singleEdge = mmPerPx * subpixelPx;
  const averaged = edges > 0 ? singleEdge / Math.sqrt(edges) : Infinity;
  return {
    singleEdgeMm: singleEdge,
    averagedMm: averaged,
    toleranceRatio: toleranceMm > 0 ? toleranceMm / averaged : NaN,
    passes: toleranceMm > 0 ? averaged <= toleranceMm : null,
  };
}

/* ---------------- 4. Height / tilt measurement error ---------------- */
/** Lateral shift from a height offset (entocentric perspective) plus the
 *  footprint error of a tilted feature. */
export function heightTiltError({ heightMm, tiltDeg, featureMm, focalMm, width, pitchUm }) {
  const sensorW = (width * pitchUm) / 1000;
  const heightShiftMm = focalMm > 0 ? (heightMm * sensorW) / (2 * focalMm) : Infinity;
  const tiltErrorMm = Math.abs(Math.tan((tiltDeg * Math.PI) / 180)) * featureMm;
  return {
    heightShiftMm,
    tiltErrorMm,
    totalMm: Math.hypot(heightShiftMm, tiltErrorMm),
  };
}

/* ---------------- 5. Thermal expansion ---------------- */
export const MATERIALS = { steel: 11.7, stainless: 16, aluminium: 23, brass: 18.5, invar: 1.2 };

export function thermalExpansion({ lengthMm, deltaTK, alphaPpm }) {
  const deltaMm = lengthMm * alphaPpm * 1e-6 * deltaTK;
  return {
    deltaMm,
    deltaUm: deltaMm * 1000,
    ppm: alphaPpm * deltaTK,
  };
}

/* ---------------- 6. USAF 1951 resolution ---------------- */
/** Target-plane frequency and bar width; with a magnification and pixel pitch,
 *  the bar width on the sensor and how many pixels sample one bar. */
export function usaf1951({ group, element, magnification = 1, pitchUm = 0 }) {
  const lpmm = 2 ** (group + (element - 1) / 6);
  const barWidthUm = lpmm > 0 ? 1000 / (2 * lpmm) : Infinity;
  const imageBarUm = barWidthUm * magnification;
  const pxPerBar = pitchUm > 0 ? imageBarUm / pitchUm : Infinity;
  return {
    lpmm,
    barWidthUm,
    linePairUm: lpmm > 0 ? 1000 / lpmm : Infinity,
    imageLpmm: magnification > 0 ? lpmm / magnification : Infinity,
    imageBarUm,
    pxPerBar,
    // Nyquist needs one pixel per bar (two per line pair); two per bar is comfortable.
    verdict: pxPerBar >= 2 ? 'resolvable' : pxPerBar >= 1 ? 'marginal' : 'beyond sampling',
  };
}

/* ---------------- 7. Telecentric range ---------------- */
/** Depth over which defocus blur stays within one pixel, and the lateral shift
 *  caused by a residual non-telecentric angle over that depth. */
export function telecentricRange({ fNumber, m = 0, pitchUm, residualAngleMrad = 0 }) {
  const nw = fNumber * (1 + m);
  const u = nw > 0 ? Math.atan(1 / (2 * nw)) : 0;
  const blurPerMm = 2 * Math.tan(u); // mm of blur per mm of defocus
  const onePxDepthMm = blurPerMm > 0 ? (pitchUm / 1000) / blurPerMm : Infinity;
  const angleRad = residualAngleMrad / 1000;
  return {
    halfAngleRad: u,
    onePxDepthMm,
    shiftAtDepthMm: isFinite(onePxDepthMm) ? onePxDepthMm * Math.tan(angleRad) : Infinity,
  };
}

/* ---------------- 8. Close-up rings ---------------- */
export function closeUpRings({ focalMm, objectDistanceMm, ringMm }) {
  const m0 = objectDistanceMm > focalMm ? focalMm / (objectDistanceMm - focalMm) : Infinity;
  const m1 = isFinite(m0) ? m0 + ringMm / focalMm : Infinity;
  const s1 = m1 > 0 && isFinite(m1) ? focalMm * (1 + 1 / m1) : Infinity;
  return {
    m0,
    m1,
    objectDistanceChangeMm: objectDistanceMm - s1,
    exposureFactor: isFinite(m1) && isFinite(m0) ? ((1 + m1) / (1 + m0)) ** 2 : Infinity,
  };
}

/* ---------------- 9. Distortion & vignetting ---------------- */
export function distortionVignetting({ distortionPct, imageHalfWidthPx, focalMm, imageHeightMm }) {
  const shiftPx = (distortionPct / 100) * imageHalfWidthPx;
  const theta = focalMm > 0 ? Math.atan(imageHeightMm / focalMm) : 0;
  const relIllum = Math.cos(theta) ** 4;
  return { shiftPx, fieldAngleDeg: (theta * 180) / Math.PI, relativeIllumination: relIllum };
}

/* ---------------- 10. Illumination geometry ---------------- */
export function illuminationGeometry({ fovMm, objectDistanceMm, backlightDistanceMm, halfAngleDeg }) {
  const half = (halfAngleDeg * Math.PI) / 180;
  const litDiameterMm = 2 * objectDistanceMm * Math.tan(half);
  const backlightMm = objectDistanceMm > 0 ? (fovMm * backlightDistanceMm) / objectDistanceMm : Infinity;
  return {
    litDiameterMm,
    backlightMm,
    marginMm: litDiameterMm - fovMm,
  };
}

/* ---------------- 11. Laser triangulation ---------------- */
export function laserTriangulation({ workingDistanceMm, lineAngleDeg, triangulationAngleDeg, focalMm, pitchUm }) {
  const lineHalf = ((lineAngleDeg / 2) * Math.PI) / 180;
  const tri = (triangulationAngleDeg * Math.PI) / 180;
  const lineLengthMm = 2 * workingDistanceMm * Math.tan(lineHalf);
  const m = workingDistanceMm > 0 ? focalMm / workingDistanceMm : Infinity;
  const heightPerPxMm = m > 0 && Math.tan(tri) > 0 ? ((pitchUm / 1000) * workingDistanceMm) / (focalMm * Math.tan(tri)) : Infinity;
  return {
    lineLengthMm,
    lateralUmPerPx: m > 0 ? (pitchUm / 1000) / m * 1000 : Infinity,
    heightUmPerPx: heightPerPxMm * 1000,
  };
}

/* ---------------- 12. LED strobe ---------------- */
export function ledStrobe({ pulseUs, frequencyHz, peakPowerW, speedMmS, mmPerPx }) {
  const duty = Math.min(1, pulseUs * 1e-6 * frequencyHz);
  const motionMm = speedMmS * pulseUs * 1e-6;
  return {
    duty,
    averagePowerW: peakPowerW * duty,
    energyMj: (peakPowerW * pulseUs) / 1000,
    motionMm,
    motionPx: mmPerPx > 0 ? motionMm / mmPerPx : Infinity,
    maxPulseUsForHalfPx: speedMmS > 0 ? (0.5 * mmPerPx / speedMmS) * 1e6 : Infinity,
  };
}

/* ---------------- 13. Line scan ---------------- */
export function lineScan({ conveyorMmS, objectPxUm, widthPx, bitDepth }) {
  const mmPerLine = objectPxUm / 1000;
  const lineRate = mmPerLine > 0 ? conveyorMmS / mmPerLine : Infinity;
  return {
    mmPerLine,
    lineRateHz: lineRate,
    dataRateMbps: (lineRate * widthPx * bitDepth) / 1e6,
    maxExposureUs: conveyorMmS > 0 ? (mmPerLine / conveyorMmS) * 1e6 : Infinity,
  };
}

/* ---------------- 14. Encoder sync ---------------- */
export function encoderSync({ encoderPulsesPerMm, objectPxUm }) {
  const umPerTick = encoderPulsesPerMm > 0 ? 1000 / encoderPulsesPerMm : Infinity;
  const ticksPerPx = umPerTick > 0 ? objectPxUm / umPerTick : Infinity;
  return {
    umPerTick,
    ticksPerPx,
    oversampling: ticksPerPx,
    divider: isFinite(ticksPerPx) ? Math.max(1, Math.round(ticksPerPx)) : NaN,
  };
}

/* ==================== Machine-vision extensions ==================== */

/* ---------------- 15. Camera interface bandwidth ---------------- */
export const INTERFACES = {
  gige: { label: 'GigE Vision (1 GbE)', mbps: 1000 },
  usb3: { label: 'USB3 Vision', mbps: 5000 },
  cameralink: { label: 'Camera Link Base', mbps: 2040 },
  coaxpress: { label: 'CoaXPress 6', mbps: 6250 },
};

export function interfaceBandwidth({ interfaceKey = 'gige', widthPx, heightPx, bitDepth, fps = 1, overhead = 0 }) {
  const iface = INTERFACES[interfaceKey] ?? INTERFACES.gige;
  const frameBits = widthPx * heightPx * bitDepth * (1 + overhead);
  return {
    ifaceLabel: iface.label,
    ifaceMbps: iface.mbps,
    frameMb: frameBits / 1e6,
    bytesPerFrame: frameBits / 8,
    maxFps: frameBits > 0 ? (iface.mbps * 1e6) / frameBits : Infinity,
    utilisation: frameBits > 0 ? (fps * frameBits) / (iface.mbps * 1e6) : Infinity,
  };
}

/* ---------------- 16. Colour pipeline ---------------- */
export const BAYER_PATTERNS = ['RGGB', 'BGGR', 'GRBG', 'GBRG'];

export function colourPipeline({ widthPx, heightPx, bayer = 'RGGB', qeR = 0.45, qeG = 0.55, qeB = 0.35, illuminantK = 5000 }) {
  const pattern = BAYER_PATTERNS.includes(bayer) ? bayer : 'RGGB';
  const pixels = widthPx * heightPx;
  const radiance = {
    r: planckSpectralRadiance(illuminantK, 0.6),
    g: planckSpectralRadiance(illuminantK, 0.55),
    b: planckSpectralRadiance(illuminantK, 0.45),
  };
  const response = { r: qeR * radiance.r, g: qeG * radiance.g, b: qeB * radiance.b };
  const wb = { r: response.g / response.r, g: 1, b: response.g / response.b };
  return {
    pattern,
    pixels,
    pixelsPerColour: pixels / 4,
    greenPixels: pixels / 2,
    relativeQe: { r: qeR, g: qeG, b: qeB },
    whiteBalanceGain: wb,
    wbGainDb: { r: 20 * Math.log10(wb.r), g: 0, b: 20 * Math.log10(wb.b) },
  };
}

/* ---------------- 17. Trigger & timing ---------------- */
export function triggerTiming({ latencyUs, jitterUs, strobeDelayUs, speedMmS, mmPerPx, exposureUs }) {
  const totalDelayUs = latencyUs + strobeDelayUs;
  return {
    jitterPx: mmPerPx > 0 ? (speedMmS * jitterUs) / 1e6 / mmPerPx : Infinity,
    latencyDistanceMm: (speedMmS * latencyUs) / 1e6,
    totalDelayUs,
    delayDistanceMm: (speedMmS * totalDelayUs) / 1e6,
    maxLineRateHz: exposureUs > 0 ? 1e6 / exposureUs : Infinity,
  };
}

/* ---------------- 18. Lens–sensor compatibility ---------------- */
export function lensSensorCompatibility({ imageCircleMm, widthPx, heightPx, pitchUm, mountFlangeMm, lensFlangeMm }) {
  const size = sensorSizeMm(widthPx, heightPx, pitchUm);
  return {
    diagonalMm: size.diagonalMm,
    coverage: imageCircleMm > 0 ? Math.min(1, imageCircleMm / size.diagonalMm) : 0,
    fits: imageCircleMm >= size.diagonalMm,
    backFocusMarginMm: lensFlangeMm - mountFlangeMm,
    maskHeightMm: Math.min(size.heightMm, imageCircleMm),
  };
}

/* ---------------- 19. Telecentric vs entocentric ---------------- */
export function telecentricComparison({ heightMm, fovMm, focalMm, widthPx, pitchUm }) {
  const sensorW = (widthPx * pitchUm) / 1000;
  const workingDistanceMm = focalMm > 0 ? (fovMm * focalMm) / sensorW : Infinity;
  const entocentricShiftMm = workingDistanceMm > 0 ? (heightMm * fovMm) / (2 * workingDistanceMm) : Infinity;
  const mmPerPx = widthPx > 0 ? fovMm / widthPx : Infinity;
  return {
    workingDistanceMm,
    entocentricShiftMm,
    entocentricShiftPx: mmPerPx > 0 ? entocentricShiftMm / mmPerPx : Infinity,
    telecentricShiftMm: 0,
    advantagePx: mmPerPx > 0 ? entocentricShiftMm / mmPerPx : Infinity,
  };
}

/* ---------------- 20. Polarisation ---------------- */
export function polarisation({ i0, i45, i90, i135 }) {
  const s0 = (i0 + i45 + i90 + i135) / 2;
  const s1 = i0 - i90;
  const s2 = i45 - i135;
  const doP = s0 > 0 ? Math.min(1, Math.hypot(s1, s2) / s0) : 0;
  return {
    s0, s1, s2, doP,
    angleDeg: (0.5 * Math.atan2(s2, s1) * 180) / Math.PI,
    crossedTransmission: 1 - doP,
    contrastRatio: (1 + doP) / Math.max(1e-12, 1 - doP),
  };
}

/* ---------------- 21. Filter selector ---------------- */
export function filterSelector({ bandLowNm, bandHighNm, signalNm, ndDensity, polariserLossPct }) {
  const pass = signalNm >= bandLowNm && signalNm <= bandHighNm ? 1 : 0;
  const ndFactor = 10 ** -ndDensity;
  const polarFactor = Math.max(0, 1 - polariserLossPct / 100);
  const total = pass * ndFactor * polarFactor;
  return {
    pass, ndFactor, polarFactor, total,
    exposureFactor: total > 0 ? 1 / total : Infinity,
    stopsLost: total > 0 ? -Math.log2(total) : Infinity,
  };
}

/* ---------------- 22. Lateral chromatic aberration ---------------- */
export function chromaticAberration({ lateralCaUm, pitchUm, fieldHalfMm }) {
  const shiftPx = pitchUm > 0 ? lateralCaUm / pitchUm : Infinity;
  return {
    shiftPx,
    shiftAtHalfFieldPx: shiftPx / 2,
    umAtHalfField: lateralCaUm / 2,
    fieldHalfMm,
  };
}

/* ---------------- 23. Resolution selector ---------------- */
export function resolutionSelector({ fovWidthMm, minFeatureMm, requiredPxPerFeature = 3, widthPx, heightPx }) {
  const requiredPxWidth = minFeatureMm > 0 ? (fovWidthMm / minFeatureMm) * requiredPxPerFeature : Infinity;
  const aspect = widthPx > 0 ? heightPx / widthPx : 1;
  const mmPerPx = widthPx > 0 ? fovWidthMm / widthPx : Infinity;
  const currentPxPerFeature = mmPerPx > 0 ? minFeatureMm / mmPerPx : 0;
  return {
    requiredPxWidth,
    requiredHeight: requiredPxWidth * aspect,
    requiredMp: (requiredPxWidth * requiredPxWidth * aspect) / 1e6,
    currentPxPerFeature,
    passes: currentPxPerFeature >= requiredPxPerFeature,
  };
}

/* ---------------- 24. Defect detectability ---------------- */
/** Rose-model detectability: a defect covering N pixels has an integrated SNR
 *  of (per-pixel contrast SNR)·√N. A defect smaller than one pixel is diluted:
 *  its contrast scales with the fraction of the pixel it covers. */
export function defectDetectability({ defectMm, mmPerPx, contrastPct, signalElectrons, noiseElectrons }) {
  const defectPx = mmPerPx > 0 ? defectMm / mmPerPx : Infinity;
  const areaPx = defectPx * defectPx;
  const contrast = Math.min(1, Math.max(0, contrastPct / 100));
  const fill = Math.min(1, areaPx);
  const signal = contrast * fill * signalElectrons;
  const pixelSnr = noiseElectrons > 0 ? signal / noiseElectrons : Infinity;
  const snr = pixelSnr * Math.sqrt(Math.max(1, areaPx));
  return {
    defectPx,
    areaPx,
    signalElectrons: signal,
    pixelSnr,
    snr,
    detectable: defectPx >= 3 && snr >= 5,
  };
}

/* ---------------- 25. Occlusion / view through opening ---------------- */
export function occlusionCheck({ featureDepthMm, openingMm, cameraAngleDeg, workingDistanceMm = 0 }) {
  const theta = (cameraAngleDeg * Math.PI) / 180;
  const offsetMm = Math.abs(featureDepthMm) * Math.tan(theta);
  const clearanceMm = openingMm / 2 - offsetMm;
  return {
    offsetMm,
    clearanceMm,
    requiredOpeningMm: 2 * offsetMm,
    visible: clearanceMm > 1e-6,
    viewAngleLimitDeg: featureDepthMm > 0 ? (Math.atan(openingMm / (2 * Math.abs(featureDepthMm))) * 180) / Math.PI : 90,
    workingDistanceMm,
  };
}

/* ---------------- 26. Calibration uncertainty budget ---------------- */
export function calibrationBudget({ targetPitchErrorUm, residualPx, mmPerPx, points, repeatabilityPx }) {
  const residualMm = residualPx * mmPerPx;
  const repeatMm = repeatabilityPx * mmPerPx;
  const targetMm = targetPitchErrorUm / 1000;
  const totalMm = Math.sqrt(residualMm ** 2 / Math.max(1, points) + repeatMm ** 2 + targetMm ** 2);
  return {
    residualMm,
    repeatMm,
    targetMm,
    totalMm,
    totalPx: mmPerPx > 0 ? totalMm / mmPerPx : Infinity,
  };
}

/* ---------------- 27. Gauge R&R ---------------- */
/** AIAG MSA: inputs are 1σ standard deviations. %Tolerance compares the 6σ
 *  study variation with the tolerance width; ndc = 1.41 · σ_parts / σ_GRR. */
export function gaugeRR({ repeatabilityMm, reproducibilityMm, toleranceMm, partVariationMm = 0, studySigmas = 6 }) {
  const grrMm = Math.hypot(repeatabilityMm, reproducibilityMm);
  const pctTolerance = toleranceMm > 0 ? ((studySigmas * grrMm) / toleranceMm) * 100 : Infinity;
  const ndcRaw = grrMm > 0 ? (1.41 * partVariationMm) / grrMm : Infinity;
  return {
    grrMm,
    studyVariationMm: studySigmas * grrMm,
    pctTolerance,
    ndc: partVariationMm > 0 ? Math.floor(ndcRaw) : NaN,
    verdict: pctTolerance < 10 ? 'excellent' : pctTolerance <= 30 ? 'acceptable' : 'fail',
  };
}

/* ---------------- 28. Throughput & cycle time ---------------- */
export function throughput({ exposureUs, processingMs, transferMs = 0, partsPerFrame = 1 }) {
  const cycleMs = exposureUs / 1000 + processingMs + transferMs;
  return {
    cycleMs,
    partsPerHour: cycleMs > 0 ? (3600 / (cycleMs / 1000)) * partsPerFrame : Infinity,
    exposureShare: cycleMs > 0 ? (exposureUs / 1000 / cycleMs) * 100 : 0,
  };
}

/* ---------------- 29. Inspection ROI ---------------- */
/** Labour saved by automating inspection. The investment is the system cost
 *  plus the setup labour; payback is expressed in parts and in months. */
export function inspectionRoi({ manualSeconds, autoSeconds, hourlyCost, setupHours = 0, systemCost = 0, partsPerYear }) {
  const savedSeconds = Math.max(0, manualSeconds - autoSeconds);
  const savedHoursPerPart = savedSeconds / 3600;
  const savingPerPart = savedHoursPerPart * hourlyCost;
  const annualHours = savedHoursPerPart * partsPerYear;
  const annualSaving = annualHours * hourlyCost;
  const investment = systemCost + setupHours * hourlyCost;
  return {
    savedSeconds,
    savedHoursPerPart,
    savingPerPart,
    annualHours,
    annualSaving,
    investment,
    netFirstYear: annualSaving - investment,
    paybackParts: savingPerPart > 0 ? investment / savingPerPart : Infinity,
    paybackMonths: annualSaving > 0 ? (investment / annualSaving) * 12 : Infinity,
  };
}

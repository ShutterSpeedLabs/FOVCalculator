/* ============================================================
   Industrial / machine-vision math
   FOV solving, magnification, accuracy planning, perspective
   errors, USAF 1951, telecentric range, close-up rings,
   distortion/vignetting, illumination geometry, laser
   triangulation, LED strobing, line scan and encoder sync.
   Pure functions; first-order models are stated in the pages.
   ============================================================ */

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
export function usaf1951({ group, element }) {
  const lpmm = 2 ** (group + (element - 1) / 6);
  return {
    lpmm,
    barWidthUm: lpmm > 0 ? 1000 / (2 * lpmm) : Infinity,
    linePairUm: lpmm > 0 ? 1000 / lpmm : Infinity,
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
  const angleRad = (residualAngleMrad * Math.PI) / 180 / 1000;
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

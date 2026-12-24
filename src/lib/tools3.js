/* ============================================================
   EO/IR & ISR system-engineering tools (pure functions):
   NETD from detector specs, athermalization, GSD & footprint,
   NIIRS via GIQE 4 / 5, MRT-based TTP range, line-of-sight
   stability, glass-to-glass latency and error budgets.
   ============================================================ */
import { bandRadiance } from './tools.js';
import { mrtdCurvesFromNetd, sortedCurve, logInterp } from './math.js';

/* ---------------- NETD from detector specifications ---------------- */
/** Band radiance contrast ∂L/∂T, W/(cm²·sr·K), by central difference. */
export function radianceContrast(T, l1Um, l2Um) {
  const d = 0.5;
  return ((bandRadiance(T + d, l1Um, l2Um) - bandRadiance(T - d, l1Um, l2Um)) / (2 * d)) * 1e-4; // per m² → per cm²
}

/**
 * Classic background-limited NETD (Lloyd; Holst):
 * NETD = 4·N²·√Δf / (π·τ·√A_d·D*·∂L/∂T),  A_d in cm², D* in cm·√Hz/W.
 * Noise bandwidth from integration time: Δf = 1 / (2·t_int).
 */
export function netdFromDetector({ dStar, pitchUm, fNumber, tIntMs, transmission = 0.8, l1Um, l2Um, sceneK = 300 }) {
  const areaCm2 = (pitchUm * 1e-4) ** 2;
  const bandwidthHz = tIntMs > 0 ? 1 / (2 * tIntMs * 1e-3) : Infinity;
  const dLdT = radianceContrast(sceneK, l1Um, l2Um);
  const netdK = (4 * fNumber ** 2 * Math.sqrt(bandwidthHz)) / (Math.PI * transmission * Math.sqrt(areaCm2) * dStar * dLdT);
  return { areaCm2, bandwidthHz, dLdT, netdK, netdMk: netdK * 1000 };
}

/* ---------------- Athermalization ---------------- */
/** Typical material data near 10 µm (Ge dn/dT published; others typical — check vendor data). */
export const LENS_MATERIALS = {
  ge: { label: 'Germanium', n: 4.003, dndt: 396e-6, alpha: 5.9e-6 },
  si: { label: 'Silicon (MWIR)', n: 3.425, dndt: 160e-6, alpha: 2.6e-6 },
  znse: { label: 'Zinc selenide', n: 2.403, dndt: 61e-6, alpha: 7.1e-6 },
  zns: { label: 'Zinc sulfide', n: 2.192, dndt: 41e-6, alpha: 6.6e-6 },
  chalco: { label: 'Chalcogenide (AMTIR-1 class)', n: 2.497, dndt: 72e-6, alpha: 12e-6 },
  bk7: { label: 'N-BK7 (visible)', n: 1.517, dndt: 3.6e-6, alpha: 7.1e-6 },
};
export const HOUSING_MATERIALS = {
  al: { label: 'Aluminium', alpha: 23.6e-6 },
  ti: { label: 'Titanium', alpha: 8.6e-6 },
  steel: { label: 'Stainless steel', alpha: 16e-6 },
  invar: { label: 'Invar', alpha: 1.2e-6 },
};

/**
 * Thin-lens thermal defocus. Thermal glass constant TGC = α_L − (dn/dT)/(n − 1);
 * focal change δf = f·ΔT·TGC; the housing moves the detector by α_H·f·ΔT;
 * net defocus = δf − δh. Compared with the depth of focus ±2·λ·N².
 */
export function athermalization({ focalMm, deltaTK, n, dndt, alphaLens, alphaHousing, fNumber, wavelengthUm }) {
  const tgc = alphaLens - dndt / (n - 1);
  const focalShiftMm = focalMm * deltaTK * tgc;
  const housingShiftMm = focalMm * deltaTK * alphaHousing;
  const defocusMm = focalShiftMm - housingShiftMm;
  const depthOfFocusMm = 2 * (wavelengthUm / 1000) * fNumber ** 2;
  return {
    tgc,
    focalShiftMm,
    housingShiftMm,
    defocusMm,
    depthOfFocusMm,
    ratio: depthOfFocusMm > 0 ? Math.abs(defocusMm) / depthOfFocusMm : Infinity,
    // Housing α that would cancel the lens shift (passive athermalization target).
    idealHousingAlpha: tgc,
    // Temperature swing that just uses up the depth of focus.
    maxDeltaTK: Math.abs(tgc - alphaHousing) > 0 ? depthOfFocusMm / (focalMm * Math.abs(tgc - alphaHousing)) : Infinity,
  };
}

/* ---------------- GSD & footprint (airborne / elevated) ---------------- */
/**
 * Look angle θ measured from nadir. Slant range R = H / cos θ.
 * GSD across the line of sight = R·IFOV; along it (range direction) = R·IFOV / cos θ.
 */
export function gsdFootprint({ altitudeM, lookDeg, pitchUm, focalMm, width, height, groundSpeedMs = 0 }) {
  const ifov = pitchUm / 1000 / focalMm; // rad
  const th = (lookDeg * Math.PI) / 180;
  const hfov = 2 * Math.atan((width * pitchUm) / 1000 / (2 * focalMm));
  const vfov = 2 * Math.atan((height * pitchUm) / 1000 / (2 * focalMm));
  const slantM = altitudeM / Math.cos(th);
  const gsdCross = slantM * ifov;
  const gsdAlong = gsdCross / Math.cos(th);
  const near = th - vfov / 2;
  const far = th + vfov / 2;
  const groundNear = altitudeM * Math.tan(near);
  const groundFar = far < Math.PI / 2 ? altitudeM * Math.tan(far) : Infinity;
  const swathM = 2 * slantM * Math.tan(hfov / 2);
  return {
    ifovUrad: ifov * 1e6,
    slantM,
    gsdNadirM: altitudeM * ifov,
    gsdCrossM: gsdCross,
    gsdAlongM: gsdAlong,
    gsdGeoMeanM: Math.sqrt(gsdCross * gsdAlong),
    groundNearM: groundNear,
    groundFarM: groundFar,
    footprintDepthM: groundFar - groundNear,
    swathM,
    coverageKm2PerH: (swathM * groundSpeedMs * 3600) / 1e6,
    horizonCut: far >= Math.PI / 2,
  };
}

/* ---------------- NIIRS via the General Image Quality Equation ---------------- */
/**
 * GIQE 4 (Leachtenauer et al.): GSD in inches (geometric mean).
 * RER ≥ 0.9: 10.251 − 3.32 log GSD + 1.559 log RER − 0.656 H − 0.344 G/SNR
 * RER < 0.9: 10.251 − 3.16 log GSD + 2.817 log RER − 0.656 H − 0.344 G/SNR
 */
export function giqe4({ gsdM, rer, overshootH, noiseGainG, snr }) {
  const gsdIn = gsdM / 0.0254;
  const [a, b] = rer >= 0.9 ? [3.32, 1.559] : [3.16, 2.817];
  return 10.251 - a * Math.log10(gsdIn) + b * Math.log10(rer) - 0.656 * overshootH - (0.344 * noiseGainG) / snr;
}

/** GIQE 5 (NGA, 2015), GSD in metres: 4.274 − 3.32 log GSD + 3.32 (1 − e^(−1.9/SNR)) log RER − 2 (log RER)⁴ − 1.8/SNR. */
export function giqe5({ gsdM, rer, snr }) {
  const lr = Math.log10(rer);
  return 4.274 - 3.32 * Math.log10(gsdM) + 3.32 * (1 - Math.exp(-1.9 / snr)) * lr - 2 * lr ** 4 - 1.8 / snr;
}

/* ---------------- MRT-based TTP range (thermal) ---------------- */
/** Target transfer probability function (NV-IPM): E = 1.51 + 0.24·(V/V50). */
export const ttpExponent = (v, v50) => 1.51 + 0.24 * (v / v50);
export const ttpf = (v, v50) => {
  if (!(v > 0 && v50 > 0)) return 0;
  // 1 / (1 + (V/V50)^−E) is identical but cannot overflow when V ≫ V50 (E grows with V).
  return 1 / (1 + (v / v50) ** -ttpExponent(v, v50));
};

/**
 * TTP metric for a thermal imager using the MRT curve as the threshold:
 * TTP(ΔT) = ∫ √(ΔT / MRT(ν)) dν over frequencies where MRT(ν) < ΔT  [cycles/mrad].
 * Resolvable cycles on target V = TTP · CD / R  (CD in m, R in km → mrad).
 * Integration stops at the Nyquist frequency 1/(2·IFOV): beyond it a staring
 * array aliases rather than resolves.
 */
export function ttpMetric(deltaT, mrtCurve, steps = 200, nuLimit = Infinity) {
  const c = sortedCurve(mrtCurve);
  if (c.length < 2 || !(deltaT > 0)) return 0;
  const nus = c.map((p) => p.nu);
  const dts = c.map((p) => p.dt);
  const lo = nus[0] / 10;
  // Highest frequency still resolvable at this contrast (MRT rises with ν).
  // ...and never beyond the sampling (Nyquist) limit of a staring array.
  const nuMax = Math.min(logInterp(dts, nus, deltaT), nuLimit);
  if (!(nuMax > lo)) return 0;
  const h = (nuMax - lo) / steps;
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    const nu = lo + (i + 0.5) * h;
    const mrt = logInterp(nus, dts, nu);
    if (mrt < deltaT) sum += Math.sqrt(deltaT / mrt) * h;
  }
  return sum;
}

/**
 * TTP(ΔT) depends only on the camera (MRT curve and Nyquist), so it is tabulated
 * once on a log-ΔT grid and interpolated — the range solver then needs no
 * integration per trial range. Memoised per camera and ΔT₀ (small LRU).
 */
const ttpTables = new Map();
function ttpTable(mrt, nyquist, deltaT0, key) {
  if (ttpTables.has(key)) return ttpTables.get(key);
  // The MRT curve is extrapolated below its first point, so start well below it.
  const minDt = Math.min(...mrt.map((p) => p.dt)) / 1000;
  const lo = Math.log(Math.min(minDt, deltaT0 / 10)), hi = Math.log(deltaT0 * 1.000001);
  const n = 240;
  const xs = [], ys = [];
  for (let i = 0; i <= n; i++) {
    const lx = lo + ((hi - lo) * i) / n;
    xs.push(lx);
    ys.push(Math.log(Math.max(1e-300, ttpMetric(Math.exp(lx), mrt, 200, nyquist)))); // log–log: TTP ~ power law at low ΔT
  }
  const fn = (dT) => {
    if (!(dT > 0)) return 0;
    const lx = Math.log(dT);
    if (lx <= lo || lx >= hi) return ttpMetric(dT, mrt, 200, nyquist); // outside the table: integrate
    const t = ((lx - lo) / (hi - lo)) * n;
    const i = Math.min(n - 1, Math.floor(t));
    const v = Math.exp(ys[i] + (ys[i + 1] - ys[i]) * (t - i));
    return v < 1e-200 ? 0 : v;
  };
  ttpTables.set(key, fn);
  if (ttpTables.size > 24) ttpTables.delete(ttpTables.keys().next().value);
  return fn;
}

/** TTP range performance: probability vs range and the range for a given probability. */
export function ttpRange({ netd, pitchUm, focalMm, cdM, deltaT0, sigmaPerKm, v50 }) {
  const curves = mrtdCurvesFromNetd(netd, pitchUm, focalMm);
  // Average H/V MRT by geometric mean of the two curves at matching frequencies.
  const mrt = curves.h.map((p, i) => ({ nu: p.nu, dt: Math.sqrt(p.dt * curves.v[i].dt) }));
  const nyquist = 1 / (2 * (pitchUm / focalMm)); // cycles/mrad
  const ttpOf = ttpTable(mrt, nyquist, deltaT0, [netd, pitchUm, focalMm, deltaT0].join('|'));
  const at = (rKm) => {
    const dT = deltaT0 * Math.exp(-sigmaPerKm * rKm);
    const ttp = ttpOf(dT);
    const v = rKm > 0 ? (ttp * cdM) / rKm : Infinity;
    return { rKm, dT, ttp, v, p: rKm > 0 ? ttpf(v, v50) : 1 };
  };
  const rangeFor = (prob) => {
    let lo = 0.001, hi = 0.01;
    while (at(hi).p > prob && hi < 1000) hi *= 1.5;
    if (hi >= 1000) return Infinity;
    for (let i = 0; i < 60; i++) {
      const mid = Math.sqrt(lo * hi);
      if (at(mid).p > prob) lo = mid; else hi = mid;
    }
    return Math.sqrt(lo * hi);
  };
  return { at, rangeFor, mrt, nyquist };
}

/* ---------------- Line-of-sight stability ---------------- */
/** RSS of independent jitter terms (µrad RMS) and the Gaussian jitter MTF at Nyquist. */
export function losBudget({ termsUrad, pitchUm, focalMm }) {
  const ifovUrad = (pitchUm / focalMm) * 1000;
  const rss = Math.sqrt(termsUrad.reduce((s, t) => s + Math.max(0, t) ** 2, 0));
  const nyquistPerUrad = 1 / (2 * ifovUrad);
  return {
    ifovUrad,
    rssUrad: rss,
    worstCaseUrad: termsUrad.reduce((s, t) => s + Math.max(0, t), 0),
    fractionOfIfov: rss / ifovUrad,
    jitterMtfNyquist: Math.exp(-2 * Math.PI ** 2 * rss ** 2 * nyquistPerUrad ** 2),
    largestShare: rss > 0 ? Math.max(...termsUrad.map((t) => Math.max(0, t) ** 2)) / rss ** 2 : 0,
  };
}

/* ---------------- Glass-to-glass latency ---------------- */
/**
 * Latency from the middle of the exposure to light leaving the display.
 * Display contributes half a refresh period on average plus the panel response.
 */
export function latencyBudget({ exposureMs, readoutMs, ispMs, encodeMs, linkMs, decodeMs, displayHz, panelMs, rateDegPerSec = 0, ifovMrad = 0 }) {
  const terms = {
    exposure: exposureMs / 2,
    readout: readoutMs,
    isp: ispMs,
    encode: encodeMs,
    link: linkMs,
    decode: decodeMs,
    display: (displayHz > 0 ? 1000 / displayHz / 2 : 0) + panelMs,
  };
  const totalMs = Object.values(terms).reduce((s, v) => s + Math.max(0, v), 0);
  const lagMrad = (rateDegPerSec * Math.PI) / 180 * 1000 * (totalMs / 1000);
  return { terms, totalMs, lagMrad, lagPx: ifovMrad > 0 ? lagMrad / ifovMrad : Infinity };
}

/* ---------------- Generic error budget ---------------- */
export function errorBudget({ terms, requirement = NaN }) {
  const vals = terms.map((t) => Math.abs(t)).filter(Number.isFinite);
  const rss = Math.sqrt(vals.reduce((s, t) => s + t * t, 0));
  const worst = vals.reduce((s, t) => s + t, 0);
  return {
    rss,
    worst,
    shares: vals.map((t) => (rss > 0 ? (t * t) / (rss * rss) : 0)),
    marginRss: Number.isFinite(requirement) && requirement > 0 ? (requirement - rss) / requirement : NaN,
    marginWorst: Number.isFinite(requirement) && requirement > 0 ? (requirement - worst) / requirement : NaN,
    // Equal allocation that would just meet the requirement (RSS) with n terms.
    equalAllocation: vals.length && Number.isFinite(requirement) ? requirement / Math.sqrt(vals.length) : NaN,
  };
}

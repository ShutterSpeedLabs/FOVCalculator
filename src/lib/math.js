/* ============================================================
   EO/IR Sensor Performance Calculator — pure calculation engine
   STANAG 4347 Ed.1 (Annex A/B) and Johnson criteria.
   No DOM access: everything here is unit-testable.
   ============================================================ */

/* ---------------- Targets ---------------- */
export const TARGETS = {
  HumanHeight:  { label: 'Human (1.8 m)',             dim: '1.8 m',       cd: 1.8, icon: 'human' },
  HumanWidth:   { label: 'Human (0.5 m)',             dim: '0.5 m',       cd: 0.5, icon: 'human' },
  SmallVehicle: { label: 'Small vehicle / boat (2.3 m)', dim: '2.3 m',    cd: 2.3, icon: 'vehicle' },
  Stanag:       { label: 'STANAG reference (2.3 m)',  dim: '2.3 × 2.3 m', cd: 2.3, icon: 'target' },
  Custom:       { label: 'Custom',                    dim: '',            cd: null, icon: 'ruler' },
};

export const FOCAL_LENGTHS = [6, 9, 13, 25, 35, 50, 70, 75, 100];

/* Johnson legacy criteria (line pairs per target) */
export const TASKS_LEGACY = {
  dri: [
    { task: 'Detection',      desc: 'Object present', lp50: 1.0, lp70: 1.25, lp90: 1.56 },
    { task: 'Recognition',    desc: 'Object class',   lp50: 4.0, lp70: 5.0,  lp90: 6.24 },
    { task: 'Identification', desc: 'Class member',   lp50: 6.4, lp70: 8.0,  lp90: 10.0 },
  ],
  dori: [
    { task: 'Detection',      desc: 'Object present', lp50: 1.0, lp70: 1.25, lp90: 1.56 },
    { task: 'Orientation',    desc: 'Symmetry / aspect', lp50: 1.4, lp70: 1.75, lp90: 2.18 },
    { task: 'Recognition',    desc: 'Object class',   lp50: 4.0, lp70: 5.0,  lp90: 6.24 },
    { task: 'Identification', desc: 'Class member',   lp50: 6.4, lp70: 8.0,  lp90: 10.0 },
  ],
};

/* STANAG 4347 Ed.1 para 6: 1/3/6 line pairs at 50%. 70/90 are TTPF extensions. */
export const SCALE = { '50': 1, '70': 1.25, '90': 1.56 };

export const TASKS_STANAG = {
  dri: [
    { task: 'Detection',      desc: 'Something is there', lp50: 1, lp70: 1.25, lp90: 1.56 },
    { task: 'Recognition',    desc: 'Class can be discerned', lp50: 3, lp70: 3.75, lp90: 4.68 },
    { task: 'Identification', desc: 'Specific class member', lp50: 6, lp70: 7.5, lp90: 9.36 },
  ],
  dori: [
    { task: 'Detection',      desc: 'Something is there', lp50: 1, lp70: 1.25, lp90: 1.56 },
    { task: 'Orientation',    desc: 'Non-STANAG extension', lp50: 1.4, lp70: 1.75, lp90: 2.18 },
    { task: 'Recognition',    desc: 'Class can be discerned', lp50: 3, lp70: 3.75, lp90: 4.68 },
    { task: 'Identification', desc: 'Specific class member', lp50: 6, lp70: 7.5, lp90: 9.36 },
  ],
};

export function tasksFor(mode, taskSet) {
  return (mode === 'stanag' ? TASKS_STANAG : TASKS_LEGACY)[taskSet];
}

/* ---------------- Fractional parser ---------------- */
const VULGAR = {
  '½': ' 1/2', '¼': ' 1/4', '¾': ' 3/4', '⅐': ' 1/7', '⅑': ' 1/9',
  '⅒': ' 1/10', '⅓': ' 1/3', '⅔': ' 2/3', '⅕': ' 1/5', '⅖': ' 2/5',
  '⅗': ' 3/5', '⅘': ' 4/5', '⅙': ' 1/6', '⅚': ' 5/6', '⅛': ' 1/8',
  '⅜': ' 3/8', '⅝': ' 5/8', '⅞': ' 7/8',
};

export function parseFractional(input) {
  if (input === null || input === undefined) return NaN;
  let s = String(input).trim().toLowerCase();
  if (!s) return NaN;
  s = s.replace(/[µu]?m\b|mm\b|km\b|m\b|%|px/g, '').trim();
  s = s.replace(/[½¼¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (c) => VULGAR[c]);
  s = s.replace(/\s+/g, ' ').trim();
  let m = s.match(/^([+-]?\d+(?:\.\d+)?)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/);
  if (m) {
    const whole = parseFloat(m[1]);
    const num = parseFloat(m[2]);
    const den = parseFloat(m[3]);
    if (den === 0) return NaN;
    const sign = whole < 0 ? -1 : 1;
    return sign * (Math.abs(whole) + num / den);
  }
  m = s.match(/^([+-]?\d*)\s*\/\s*(\d+)$/);
  if (m) {
    const num = m[1] === '' || m[1] === '+' || m[1] === '-' ? 0 : parseFloat(m[1]);
    const den = parseFloat(m[2]);
    if (den === 0) return NaN;
    return num / den;
  }
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return Number(s);
  return NaN;
}

export function validateRange(value, min, max, unit) {
  const n = parseFractional(value);
  if (!isFinite(n)) return 'Enter a valid number or fraction (e.g. 3 1/2, 3/4)';
  if (n < min) return 'Must be at least ' + min + ' ' + unit;
  if (n > max) return 'Must be at most ' + max + ' ' + unit;
  return null;
}

export function validateResolution(value) {
  const parts = String(value).replace(/\s+/g, '').split(/[x×]/);
  if (parts.length !== 2) return 'Use WidthxHeight (e.g. 1920x1080)';
  const w = parseFractional(parts[0]);
  const h = parseFractional(parts[1]);
  if (!isFinite(w) || !isFinite(h) || !Number.isInteger(w) || !Number.isInteger(h)) return 'Width and height must be whole numbers';
  if (w <= 0 || h <= 0) return 'Width and height must be positive';
  if (w > 10000 || h > 10000) return 'Resolution values should be less than 10000';
  return null;
}

export function parseResolution(value) {
  return String(value).replace(/\s+/g, '').split(/[x×]/).map(Number);
}

/* ---------------- Formatting ---------------- */
export const fmtNumber = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 1000) / 1000));
export const fmtPx = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
export function fmtKm(km) {
  if (!isFinite(km)) return '—';
  return km >= 1 ? km.toFixed(2) + ' km' : (km * 1000).toFixed(0) + ' m';
}

/* ---------------- Interpolation / MRTD engine ---------------- */
export function sortedCurve(curve) {
  return curve
    .filter((p) => isFinite(p.nu) && isFinite(p.dt) && p.nu > 0 && p.dt > 0)
    .sort((a, b) => a.nu - b.nu);
}

export function logInterp(xs, ys, x) {
  if (!xs.length) return NaN;
  if (!(x > 0) || !Number.isFinite(x)) return NaN;
  if (xs.length === 1) return ys[0];
  const lx = Math.log(x);
  if (lx <= Math.log(xs[0])) {
    const t = (lx - Math.log(xs[0])) / (Math.log(xs[1]) - Math.log(xs[0]));
    return Math.exp(Math.log(ys[0]) + t * (Math.log(ys[1]) - Math.log(ys[0])));
  }
  if (lx >= Math.log(xs[xs.length - 1])) {
    const n = xs.length;
    const t = (lx - Math.log(xs[n - 2])) / (Math.log(xs[n - 1]) - Math.log(xs[n - 2]));
    return Math.exp(Math.log(ys[n - 2]) + t * (Math.log(ys[n - 1]) - Math.log(ys[n - 2])));
  }
  for (let i = 0; i < xs.length - 1; i++) {
    if (x <= xs[i + 1]) {
      const t = (lx - Math.log(xs[i])) / (Math.log(xs[i + 1]) - Math.log(xs[i]));
      return Math.exp(Math.log(ys[i]) + t * (Math.log(ys[i + 1]) - Math.log(ys[i])));
    }
  }
  return ys[ys.length - 1];
}

/* Invert MRTD(ν) → SRF(ΔT) = ν at that ΔT (Annex B) */
export function srf(curve, dT) {
  const c = sortedCurve(curve);
  if (c.length < 2) return NaN;
  return logInterp(c.map((p) => p.dt), c.map((p) => p.nu), dT);
}

export function srfAverage(dT, hCurve, vCurve) {
  const h = srf(hCurve, dT);
  const v = srf(vCurve, dT);
  return isFinite(h) && isFinite(v) ? Math.sqrt(h * v) : NaN;
}

/**
 * Fast exact MRTDav for a pair of curves (Annex B step 6).
 * In log–log space both SRF curves are piecewise linear, so log SRFav = ½(log SRFh + log SRFv)
 * is piecewise linear with breakpoints at the union of the measured ΔT values. Tabulating it
 * there and interpolating the inverse reproduces the bisection exactly, without iterating.
 * The ΔT domain is clamped to [min/100, max·100] like the reference bisection.
 */
export function makeMrtdAverage(hCurve, vCurve) {
  const h = sortedCurve(hCurve);
  const v = sortedCurve(vCurve);
  if (h.length < 2 || v.length < 2) return () => NaN;
  const hx = h.map((p) => p.dt), hy = h.map((p) => p.nu);
  const vx = v.map((p) => p.dt), vy = v.map((p) => p.nu);
  const dts = [...hx, ...vx];
  const lo = Math.min(...dts) / 100;
  const hi = Math.max(...dts) * 100;
  const nodes = [...new Set([lo, ...dts, hi])].sort((a, b) => a - b);
  const srfs = [];
  const keep = [];
  for (const dt of nodes) {
    const sv = Math.sqrt(logInterp(hx, hy, dt) * logInterp(vx, vy, dt));
    if (!isFinite(sv)) return () => NaN;
    if (srfs.length && sv <= srfs[srfs.length - 1]) continue; // keep the inverse single-valued
    srfs.push(sv);
    keep.push(dt);
  }
  if (srfs.length < 2) return () => NaN;
  return (nu) => {
    if (!(nu >= 0)) return NaN;
    if (nu <= srfs[0]) return keep[0]; // includes ν = 0 (zero range), like the bisection
    if (nu >= srfs[srfs.length - 1]) return keep[keep.length - 1];
    return logInterp(srfs, keep, nu);
  };
}

/* MRTDav(ν): invert the geometric-mean SRF (Annex B step 6) — reference bisection */
export function mrtdAverageBisection(nu, hCurve, vCurve) {
  const c = sortedCurve(hCurve.concat(vCurve));
  if (c.length < 2) return NaN;
  const dts = c.map((p) => p.dt);
  let lo = Math.min(...dts) / 100;
  let hi = Math.max(...dts) * 100;
  for (let i = 0; i < 40; i++) {
    const mid = Math.sqrt(lo * hi);
    const s = srfAverage(mid, hCurve, vCurve);
    if (!isFinite(s)) return NaN;
    if (s < nu) lo = mid;
    else hi = mid;
  }
  return Math.sqrt(lo * hi);
}

/* MRTDav(ν) for one frequency (builds the fast evaluator; reuse makeMrtdAverage in loops). */
export function mrtdAverage(nu, hCurve, vCurve) {
  return makeMrtdAverage(hCurve, vCurve)(nu);
}

/* Solve STANAG intersection: ΔT(R)=ΔT₀·e^(−σR) with MRTDav(n·R/H) */
export function stanagRange(H, n, sigma, dt0, hCurve, vCurve, mrtdFn = makeMrtdAverage(hCurve, vCurve)) {
  const f = (R) => dt0 * Math.exp(-sigma * R) - mrtdFn((n * R) / H);
  let lo = 0;
  let hi = 0.01;
  let found = false;
  for (let i = 0; i < 60; i++) {
    hi *= 1.35;
    const fHi = f(hi);
    if (!isFinite(fHi)) break; // no usable bracket (NaN or infinite curves)
    if (fHi < 0) {
      found = true;
      break;
    }
    if (hi > 500) break;
  }
  if (!found) return Infinity;
  const f0 = f(lo);
  if (!isFinite(f0)) return NaN;
  if (f0 <= 0) return 0;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/* ---------------- MRTD curves from NETD ---------------- */
/* Sampling MTF model: MRTD(ν) = NETD · (1 + (ν/νc)²), with a slightly
   lower effective cut-off on the vertical axis. */
export function mrtdCurvesFromNetd(netd, pitchUm, focalMm) {
  const ifovMrad = pitchUm / 1000 / focalMm * 1000;
  const nuC = 1 / (2 * ifovMrad);
  const factors = [0.1, 0.25, 0.5, 1, 2, 4];
  return {
    h: factors.map((f) => ({ nu: f * nuC, dt: netd * (1 + (f * nuC / nuC) ** 2) })),
    v: factors.map((f) => ({ nu: f * nuC, dt: netd * (1 + (f * nuC / (nuC * 0.9)) ** 2) })),
  };
}

/* ---------------- Optics ---------------- */
export function opticsFor(resolution, pitchUm, focalLengths) {
  const [width, height] = resolution;
  const pitchMM = pitchUm / 1000;
  return focalLengths.map((f) => {
    const hFov = (2 * Math.atan((width * pitchMM) / (2 * f)) * 180) / Math.PI;
    const vFov = (2 * Math.atan((height * pitchMM) / (2 * f)) * 180) / Math.PI;
    const dFov = (2 * Math.atan((Math.sqrt(width ** 2 + height ** 2) * pitchMM) / (2 * f)) * 180) / Math.PI;
    const ifovUrad = (pitchMM / f) * 1e6;
    const ifovMrad = ifovUrad / 1000;
    return {
      f,
      hFov,
      vFov,
      dFov,
      ifovUrad,
      ifovMrad,
      ifovRad: ifovUrad * 1e-6,
      cyPerMrad: 1 / (2 * ifovMrad),
    };
  });
}

/* ---------------- Full computation ---------------- */
/**
 * Compute everything the dashboard shows.
 * @param {object} input
 * @param {number} input.width @param {number} input.height
 * @param {number} input.pitch detector pitch in µm
 * @param {number[]} input.focalLengths
 * @param {Array} input.targets [{key,label,dim,cd,icon}]
 * @param {'stanag'|'legacy'} input.mode
 * @param {'50'|'70'|'90'} input.probability
 * @param {'dri'|'dori'} input.taskSet
 * @param {'calculated'|'measured'} input.mrtdMethod
 * @param {number} input.netd
 * @param {{nu:number,dt:number}[]} input.mrtdH
 * @param {{nu:number,dt:number}[]} input.mrtdV
 * @param {number|null} input.sigma  atmospheric extinction, km⁻¹ (null = none)
 * @param {number} input.dt0 @param {number} input.bg
 */
export function compute(input) {
  const {
    width, height, pitch, focalLengths, targets,
    mode, probability, taskSet, mrtdMethod, netd,
    mrtdH, mrtdV, sigma, dt0, bg,
  } = input;

  if (!focalLengths.length) throw new Error('compute() needs at least one focal length');
  const optics = opticsFor([width, height], pitch, focalLengths);
  const isStanag = mode === 'stanag';
  const tasks = tasksFor(mode, taskSet);
  const prob = probability;
  const lp = (t, p) => t['lp' + p];
  const px = (t, p) => t['lp' + p] * 2;

  const curveCache = new Map();
  const curvesForFocal = (focal) => {
    if (!(isStanag && mrtdMethod === 'calculated')) return { h: mrtdH, v: mrtdV };
    if (!curveCache.has(focal)) curveCache.set(focal, mrtdCurvesFromNetd(netd, pitch, focal));
    return curveCache.get(focal);
  };

  const evaluators = new Map();
  const evaluatorFor = (focal, c) => {
    if (!evaluators.has(focal)) evaluators.set(focal, makeMrtdAverage(c.h, c.v));
    return evaluators.get(focal);
  };

  function rangeKm(target, task, p, o) {
    const n = px(task, p);
    if (isStanag) {
      const c = curvesForFocal(o.f);
      return stanagRange(target.cd, lp(task, p), sigma || 0, dt0, c.h, c.v, evaluatorFor(o.f, c));
    }
    return target.cd / (n * o.ifovRad) / 1000;
  }

  const rows = [];
  targets.forEach((t) =>
    focalLengths.forEach((f) => {
      const o = optics.find((x) => x.f === f);
      tasks.forEach((task) => {
        const r50 = rangeKm(t, task, '50', o);
        const r70 = rangeKm(t, task, '70', o);
        const r90 = rangeKm(t, task, '90', o);
        const rf = { '50': r50, '70': r70, '90': r90 }[prob];
        const tau = sigma !== null && isFinite(rf) ? Math.exp(-sigma * rf) : null;
        rows.push({ target: t, f, task, r50, r70, r90, tau });
      });
    })
  );

  /* STANAG reference report: official 50% criteria, 2.3 m target, first lens */
  const reportFocal = optics[0];
  const reportCurves = curvesForFocal(reportFocal.f);
  const refTarget = TARGETS.Stanag;
  const det = TASKS_STANAG.dri[0];
  const rec = TASKS_STANAG.dri[1];
  const idn = TASKS_STANAG.dri[2];
  const stanagReport = {
    detection: stanagRange(refTarget.cd, lp(det, '50'), sigma || 0, dt0, reportCurves.h, reportCurves.v, evaluatorFor(reportFocal.f, reportCurves)),
    recognition: stanagRange(refTarget.cd, lp(rec, '50'), sigma || 0, dt0, reportCurves.h, reportCurves.v, evaluatorFor(reportFocal.f, reportCurves)),
    identification: stanagRange(refTarget.cd, lp(idn, '50'), sigma || 0, dt0, reportCurves.h, reportCurves.v, evaluatorFor(reportFocal.f, reportCurves)),
  };

  const firstCurves = reportCurves;
  const mrtdAt1 = mrtdAverage(1, firstCurves.h, firstCurves.v);
  const srfAt01 = srfAverage(0.1, firstCurves.h, firstCurves.v);

  return {
    input, optics, tasks, rows, stanagReport,
    isStanag, prob, sigma, bg, dt0,
    mrtdSummary: { mrtdAt1, srfAt01 },
    curvesForFocal,
  };
}

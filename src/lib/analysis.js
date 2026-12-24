/* ============================================================
   System-engineering analysis helpers (pure, no DOM):
   statistics, percentiles, histograms, Gaussian sampling,
   tornado ordering, yield against a limit and grid sweeps.
   ============================================================ */

/** Standard normal sample (Box–Muller) from a uniform [0,1) generator. */
export function gaussian(rng) {
  let u = 0;
  while (u === 0) u = rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Perturbed value for a tolerance band.
 * normal: the ± tolerance is the 3σ limit (99.7 % inside), clipped at ±tol.
 * uniform: anywhere in ±tol with equal probability.
 */
export function samplePerturbed(nominal, tolerancePct, rng, distribution = 'normal') {
  const tol = Math.abs(nominal) * (tolerancePct / 100);
  if (!(tol > 0)) return nominal;
  const d = distribution === 'uniform'
    ? (rng() * 2 - 1) * tol
    : Math.max(-tol, Math.min(tol, (gaussian(rng) * tol) / 3));
  return nominal + d;
}

/** Linear-interpolated percentile (p in 0..100) of a sorted array. */
export function percentile(sorted, p) {
  if (!sorted.length) return NaN;
  const i = ((sorted.length - 1) * p) / 100;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

/** Summary statistics of the finite values in a sample. */
export function summarize(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  const n = v.length;
  if (!n) return { n: 0, mean: NaN, std: NaN, min: NaN, max: NaN, p5: NaN, p50: NaN, p95: NaN };
  const mean = v.reduce((s, x) => s + x, 0) / n;
  const std = n > 1 ? Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)) : 0;
  return { n, mean, std, min: v[0], max: v[n - 1], p5: percentile(v, 5), p50: percentile(v, 50), p95: percentile(v, 95) };
}

/** Fraction of finite values meeting `value op limit` (op is '>=' or '<='). */
export function yieldFraction(values, op, limit) {
  const v = values.filter(Number.isFinite);
  if (!v.length || !Number.isFinite(limit)) return NaN;
  const pass = v.filter((x) => (op === '<=' ? x <= limit : x >= limit)).length;
  return pass / v.length;
}

/** Histogram with `bins` equal-width bins over [min, max]. */
export function histogram(values, bins = 24) {
  const v = values.filter(Number.isFinite);
  if (!v.length) return { edges: [], counts: [] };
  let lo = Math.min(...v);
  let hi = Math.max(...v);
  if (lo === hi) { lo -= Math.abs(lo) * 0.01 || 1; hi += Math.abs(hi) * 0.01 || 1; }
  const w = (hi - lo) / bins;
  const counts = new Array(bins).fill(0);
  for (const x of v) counts[Math.min(bins - 1, Math.floor((x - lo) / w))]++;
  return { edges: Array.from({ length: bins + 1 }, (_, i) => lo + i * w), counts };
}

/**
 * Tornado rows sorted by swing (largest first).
 * @param {number} base output at nominal inputs
 * @param {{name: string, low: number, high: number}[]} rows output with each input at −/+ step
 */
export function tornado(base, rows) {
  return rows
    .map((r) => ({
      ...r,
      dLow: r.low - base,
      dHigh: r.high - base,
      swing: Math.abs(r.high - r.low),
      // Normalised sensitivity: % change of output per % change of input.
      elasticity: Number.isFinite(base) && base !== 0 && r.stepPct ? ((r.high - r.low) / (2 * base)) / (r.stepPct / 100) : NaN,
    }))
    .filter((r) => Number.isFinite(r.swing))
    .sort((a, b) => b.swing - a.swing);
}

/** n evenly spaced values from a to b (inclusive); log spacing when asked and both are positive. */
export function linspace(a, b, n, log = false) {
  if (n < 2) return [a];
  if (log && a > 0 && b > 0) {
    const la = Math.log(a), lb = Math.log(b);
    return Array.from({ length: n }, (_, i) => Math.exp(la + ((lb - la) * i) / (n - 1)));
  }
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}

/** Requirement check: margin is positive when met, as a fraction of the limit. */
export function requirementStatus(value, op, limit) {
  if (!Number.isFinite(value) || !Number.isFinite(limit)) {
    if (value === Infinity) return { pass: op === '>=', margin: op === '>=' ? Infinity : -Infinity };
    return { pass: null, margin: NaN };
  }
  const pass = op === '<=' ? value <= limit : value >= limit;
  const margin = limit !== 0 ? (op === '<=' ? (limit - value) / Math.abs(limit) : (value - limit) / Math.abs(limit)) : NaN;
  return { pass, margin };
}

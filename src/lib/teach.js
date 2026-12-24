/* ============================================================
   Teacher tools — pure helpers (no DOM).
   Seeded random problems, realistic value ranges, parsing the
   displayed results back to numbers and checking answers.
   ============================================================ */

/** Small, fast, seedable PRNG (mulberry32). Returns floats in [0, 1). */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Round to a "nice" value with about two significant figures (1, 1.5, 2, 2.5, 3, 4, 5, 6, 8 …). */
export function niceRound(v) {
  if (!Number.isFinite(v) || v === 0) return v;
  const sign = Math.sign(v);
  const a = Math.abs(v);
  const exp = Math.floor(Math.log10(a));
  const base = 10 ** exp;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const m = a / base;
  const best = steps.reduce((p, c) => (Math.abs(c - m) < Math.abs(p - m) ? c : p));
  return sign * Number((best * base).toPrecision(3));
}

/**
 * A realistic random value for a numeric input.
 * Varies the current value by ×0.5 … ×2 (log-uniform), clamped to [min, max],
 * rounded to a nice number and to the input's step when the step is whole.
 * @param {{value: number, min?: number, max?: number, step?: number}} spec
 * @param {() => number} rng
 */
export function randomValue(spec, rng) {
  const { value, min, max, step } = spec;
  const hasMin = Number.isFinite(min);
  const hasMax = Number.isFinite(max);
  let out;
  if (hasMin && hasMax && max - min <= 400 && Number.isInteger(step ?? 1) && (step ?? 1) >= 1 && !(value > 0 && min > 0)) {
    // Small whole-number ranges (angles, groups, counts that may be zero or negative): uniform.
    const s = step ?? 1;
    out = min + Math.round((rng() * (max - min)) / s) * s;
  } else if (value > 0) {
    out = niceRound(value * 2 ** (rng() * 2 - 1));
  } else if (value < 0) {
    out = -niceRound(-value * 2 ** (rng() * 2 - 1));
  } else {
    const hi = hasMax ? max : (hasMin ? min : 0) + 10 * (step || 1);
    out = niceRound((hasMin ? min : 0) + rng() * (hi - (hasMin ? min : 0)));
  }
  if (Number.isInteger(step) && step >= 1) out = Math.round(out / step) * step;
  if (hasMin) out = Math.max(min, out);
  if (hasMax) out = Math.min(max, out);
  return Number(out.toPrecision(6));
}

const SUPERSCRIPT_DIGITS = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };

/**
 * First number in a displayed result: handles "120,000", "5.83×10⁻⁷",
 * "−3.2" (Unicode minus), "1.2e-3", "∞". Returns NaN when there is none.
 */
export function parseDisplayedNumber(text) {
  const s = String(text ?? '').replace(/−/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1');
  if (/^\s*-?(∞|inf(inity)?\b)/i.test(s)) return s.trim().startsWith('-') ? -Infinity : Infinity;
  const m = s.match(/-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?(?:\s*×\s*10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?/);
  if (!m) return NaN;
  let n = parseFloat(m[0]);
  if (m[1]) n *= 10 ** Number([...m[1]].map((c) => SUPERSCRIPT_DIGITS[c]).join(''));
  return n;
}

/** First word of a non-numeric result, normalised ("yes", "fail", "resolvable"). */
const firstWord = (text) => String(text ?? '').trim().toLowerCase().split(/[\s·,(]+/)[0] ?? '';

/**
 * Check a student's answer against the displayed result.
 * Numbers: relative tolerance (percent), with a small absolute floor near zero.
 * Words: first word must match.
 * @returns {{correct: boolean, kind: 'number'|'word'|'empty'}}
 */
export function checkAnswer(studentText, expectedText, tolerancePct = 2) {
  if (!String(studentText ?? '').trim()) return { correct: false, kind: 'empty' };
  const expected = parseDisplayedNumber(expectedText);
  if (Number.isNaN(expected)) {
    return { correct: firstWord(studentText) === firstWord(expectedText), kind: 'word' };
  }
  const given = parseDisplayedNumber(studentText);
  if (!Number.isFinite(expected)) return { correct: given === expected, kind: 'number' };
  if (!Number.isFinite(given)) return { correct: false, kind: 'number' };
  const tol = Math.max(Math.abs(expected) * (tolerancePct / 100), 1e-9);
  return { correct: Math.abs(given - expected) <= tol, kind: 'number' };
}

/** Read teacher/student settings from a query string. */
export function teachSettings(search = '') {
  const q = new URLSearchParams(search);
  const tol = Number(q.get('tol'));
  return {
    student: q.get('teach') === '1',
    locked: q.get('explore') !== '1',
    tolerancePct: Number.isFinite(tol) && tol > 0 && tol <= 50 ? tol : 2,
  };
}

/** Add the student-mode parameters to a query string, keeping everything else. */
export function assignmentSearch(search, { explore = false, tolerancePct = 2 } = {}) {
  const q = new URLSearchParams(search);
  q.set('teach', '1');
  if (explore) q.set('explore', '1'); else q.delete('explore');
  q.set('tol', String(tolerancePct));
  return '?' + q.toString();
}

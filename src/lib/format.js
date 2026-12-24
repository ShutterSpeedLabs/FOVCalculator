/* Number formatting shared by every tool page.
   Readable for students and engineers alike: plain decimals where possible,
   thousands separators for big counts, and ×10ⁿ (not "e-7") when needed. */

const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

/** Scientific notation with 3 significant figures, e.g. 5.83×10⁻⁷. */
export function formatScientific(v) {
  const [mantissa, exponent] = v.toExponential(2).split('e');
  const exp = String(Number(exponent)).replace(/[-0-9]/g, (c) => SUPERSCRIPT[c]);
  return mantissa + '×10' + exp;
}

/**
 * Format a value for display.
 * - |v| < 10⁻⁶ or ≥ 10⁹ → 5.83×10⁻⁷
 * - 10 000 ≤ |v| < 10⁹ → 120,000 (rounded, grouped)
 * - 10⁻⁶ ≤ |v| < 0.01  → 0.00583 (3 significant figures)
 * - otherwise           → fixed with `digits` decimals
 */
export function formatNumber(v, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v < 0 ? '-∞' : '∞';
  const a = Math.abs(v);
  if (a < 1e-12) return (0).toFixed(digits);
  if (a < 1e-6 || a >= 1e9) return formatScientific(v);
  if (a >= 1e4) return Math.round(v).toLocaleString('en-US');
  if (a < 0.01) return String(Number(v.toPrecision(3)));
  return v.toFixed(digits);
}

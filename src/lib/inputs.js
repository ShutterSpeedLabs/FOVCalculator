/* Small DOM helpers shared by the tool pages. */

/** Numeric value of an input, or `fallback` when it is missing, empty or not a number. */
export function inputNumber(id, fallback = NaN) {
  const el = document.getElementById(id);
  if (!el) return fallback;
  const raw = String(el.value).trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

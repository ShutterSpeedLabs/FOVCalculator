/* ============================================================
   Per-tool settings persistence (localStorage-backed)
   Pure helpers; the DOM wiring lives in scripts/tool-settings.js
   ============================================================ */

export const TOOL_SETTINGS_KEY = 'fov-tool-settings';

/** Parse a stored JSON blob into a settings store, tolerating junk. */
export function parseStore(raw) {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

/** Merge new values into one tool's settings without touching other tools. */
export function mergeToolSettings(store, tool, values) {
  const base = store && typeof store === 'object' ? store : {};
  return { ...base, [tool]: { ...(base[tool] || {}), ...values } };
}

/** Saved settings for one tool (never null). */
export function settingsFor(store, tool) {
  const value = store && store[tool];
  return value && typeof value === 'object' ? value : {};
}

/** Apply saved settings onto a map of element id → current value. */
export function applySettings(saved, current) {
  const next = { ...current };
  for (const [id, value] of Object.entries(saved || {})) {
    if (id in next && value != null) next[id] = value;
  }
  return next;
}

/** Read query parameter values for the given element ids. */
export function toolValuesFromSearch(search, ids) {
  const q = new URLSearchParams(search);
  const out = {};
  for (const id of ids) {
    if (q.has(id)) out[id] = q.get(id);
  }
  return out;
}

/** Merge values into a search string, keeping unrelated parameters. */
export function mergeSearch(search, values) {
  const q = new URLSearchParams(search);
  for (const [key, value] of Object.entries(values)) {
    if (value == null || value === '') q.delete(key);
    else q.set(key, String(value));
  }
  const s = q.toString();
  return s ? '?' + s : '';
}

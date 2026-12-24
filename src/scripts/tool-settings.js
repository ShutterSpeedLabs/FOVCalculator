import { TOOL_SETTINGS_KEY, parseStore, mergeToolSettings, settingsFor, toolValuesFromSearch, mergeSearch } from '../lib/persist.js';

const storage = () => {
  try { return window.localStorage; } catch { return null; }
};

/**
 * Restore a tool's inputs from the URL (highest priority) or localStorage,
 * and keep both in sync as they change.
 * Call before the first render so restored values are used.
 * @param {string} tool  stable tool key, e.g. "mtf"
 * @param {string[]} ids element ids of the tool's inputs
 */
export function initToolSettings(tool, ids) {
  const ls = storage();
  const elements = ids.map((id) => document.getElementById(id)).filter(Boolean);
  let store = parseStore(ls?.getItem(TOOL_SETTINGS_KEY));

  const saved = { ...settingsFor(store, tool), ...toolValuesFromSearch(window.location.search, ids) };
  for (const el of elements) {
    if (saved[el.id] != null) el.value = saved[el.id];
  }

  const save = () => {
    if (document.documentElement.dataset.batch) return; // analysis runs: don't persist each sample
    const values = {};
    for (const el of elements) values[el.id] = el.value;
    store = mergeToolSettings(store, tool, values);
    try { ls?.setItem(TOOL_SETTINGS_KEY, JSON.stringify(store)); } catch { /* quota or disabled */ }
    try {
      window.history.replaceState(null, '', window.location.pathname + mergeSearch(window.location.search, values));
    } catch { /* history unavailable */ }
  };
  for (const el of elements) el.addEventListener('input', save);
}

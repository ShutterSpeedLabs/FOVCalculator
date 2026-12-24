/* ============================================================
   Saved projects — a whole FOVLab workspace (System configuration,
   every tool's inputs and the range calculator) as plain JSON.
   Pure helpers: validation, list updates and share-link encoding.
   ============================================================ */
import { normalizeSystem } from './system.js';

export const PROJECTS_KEY = 'fov-projects';
export const STORAGE_KEYS = { system: 'fov-system', tools: 'fov-tool-settings', calculator: 'fov-calculator-search', requirements: 'fov-requirements', results: 'fov-results' };
export const PROJECT_FORMAT = 'fovlab-project';

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Keep only string/number tool values keyed by safe ids. */
function cleanTools(tools) {
  const out = {};
  if (!isPlainObject(tools)) return out;
  for (const [tool, values] of Object.entries(tools)) {
    if (!/^[a-z0-9-]{1,60}$/.test(tool) || !isPlainObject(values)) continue;
    const kept = {};
    for (const [id, v] of Object.entries(values)) {
      if (/^[a-z0-9-]{1,60}$/.test(id) && (typeof v === 'string' || typeof v === 'number') && String(v).length <= 60) kept[id] = String(v);
    }
    out[tool] = kept;
  }
  return out;
}

/** The calculator state is a query string; keep it only if it looks like one. */
function cleanSearch(search) {
  const s = typeof search === 'string' ? search : '';
  return s.length <= 2000 && /^(\?[\w%.,~=&+-]*)?$/.test(s) ? s : '';
}

const short = (v, n = 120) => String(v ?? '').slice(0, n);
const PATH_RE = /^((tools|industrial)\/[a-z0-9-]{1,60}\/)?$/;

/** Requirements per tool path: [{metric, op, value}]. */
function cleanRequirements(reqs) {
  const out = {};
  if (!isPlainObject(reqs)) return out;
  for (const [path, list] of Object.entries(reqs)) {
    if (!PATH_RE.test(path) || !Array.isArray(list)) continue;
    out[path] = list.slice(0, 30).filter(isPlainObject).map((r) => ({ metric: short(r.metric, 80), op: r.op === '<=' ? '<=' : '>=', value: short(r.value, 30) }));
  }
  return out;
}

/** Latest result snapshots per tool path (text only, bounded). */
function cleanResults(results) {
  const out = {};
  if (!isPlainObject(results)) return out;
  const rows = (list, keys) => (Array.isArray(list) ? list.slice(0, 40).filter(isPlainObject).map((x) => Object.fromEntries(keys.map((k) => [k, short(x[k])]))) : []);
  for (const [path, snap] of Object.entries(results)) {
    if (!PATH_RE.test(path) || !isPlainObject(snap)) continue;
    out[path] = {
      title: short(snap.title, 100),
      path,
      at: typeof snap.at === 'string' && !Number.isNaN(Date.parse(snap.at)) ? snap.at : '',
      system: isPlainObject(snap.system) ? normalizeSystem(snap.system) : null,
      inputs: rows(snap.inputs, ['name', 'value', 'unit']),
      results: rows(snap.results, ['name', 'value']),
      requirements: Array.isArray(snap.requirements) ? snap.requirements.slice(0, 30).filter(isPlainObject).map((r) => ({
        metric: short(r.metric, 80), op: r.op === '<=' ? '<=' : '>=', value: short(r.value, 30),
        current: short(r.current, 40),
        pass: r.pass === true ? true : r.pass === false ? false : null,
        margin: Number.isFinite(r.margin) ? r.margin : null,
      })) : [],
    };
  }
  return out;
}

/** Build a project from the current workspace values. */
export function makeProject(name, { system, tools, calculator, requirements, results }, now = new Date()) {
  return {
    format: PROJECT_FORMAT,
    version: 1,
    name: String(name || 'Untitled project').trim().slice(0, 80) || 'Untitled project',
    savedAt: now.toISOString(),
    system: normalizeSystem(system ?? {}),
    tools: cleanTools(tools),
    calculator: cleanSearch(calculator),
    requirements: cleanRequirements(requirements),
    results: cleanResults(results),
  };
}

/** Validate untrusted JSON (an imported file or share link) into a clean project. */
export function parseProject(value) {
  const obj = typeof value === 'string' ? JSON.parse(value) : value;
  if (!isPlainObject(obj) || obj.format !== PROJECT_FORMAT) throw new Error('Not a FOVLab project file.');
  if (obj.version !== 1) throw new Error('Unsupported project version ' + obj.version + '.');
  const savedAt = typeof obj.savedAt === 'string' && !Number.isNaN(Date.parse(obj.savedAt)) ? new Date(obj.savedAt) : new Date();
  return makeProject(obj.name, obj, savedAt);
}

/** Add or replace (by name) a project; newest first. */
export function upsertProject(list, project) {
  const rest = (Array.isArray(list) ? list : []).filter((p) => p.name !== project.name);
  return [project, ...rest];
}

export function removeProject(list, name) {
  return (Array.isArray(list) ? list : []).filter((p) => p.name !== name);
}

/** Parse the stored list, dropping anything invalid. */
export function readProjectList(raw) {
  try {
    const arr = JSON.parse(raw || '[]');
    if (!Array.isArray(arr)) return [];
    return arr.flatMap((p) => { try { return [parseProject(p)]; } catch { return []; } });
  } catch {
    return [];
  }
}

/* UTF-8 safe base64url, so names with "µ" or "é" survive the URL. */
const toBase64Url = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

/** Encode a project for a "#project=…" share link. */
export function encodeProject(project) {
  return toBase64Url(JSON.stringify(project));
}

/** Decode and validate a share-link payload. Throws on anything invalid. */
export function decodeProject(payload) {
  return parseProject(fromBase64Url(String(payload)));
}

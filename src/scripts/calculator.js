/* ============================================================
   FOVLab calculator controller
   DOM wiring around the pure engine in ../lib/math.js
   ============================================================ */
import {
  TARGETS, FOCAL_LENGTHS, parseFractional, validateRange, validateResolution,
  fmtNumber, fmtPx, fmtKm, sortedCurve,
  mrtdCurvesFromNetd, compute,
} from '../lib/math.js';
import { BASE } from '../lib/url.js';
import { toast } from './toast.js';
import { explain } from './explain.js';
import { formatNumber } from '../lib/format.js';
import { initAnalysis } from './analysis.js';

/* ---------------- Local state ---------------- */
let customFocalLengths = [];
let initialChartTarget = null;
let mrtdH = [];
let mrtdV = [];
let lastChartData = null;
let lastComputed = null;
let lastValues = null;
const analysisListeners = [];

/* ---------------- Target icons ---------------- */
const ICONS = {
  human: '<circle cx="12" cy="5.2" r="2.6"/><path d="M12 8v7M12 10.5 7.5 13M12 10.5 16.5 13M12 15l-3.2 6M12 15l3.2 6"/>',
  vehicle: '<path d="M4 16V12l2.2-4.5A1.6 1.6 0 0 1 7.6 6.5h8.8a1.6 1.6 0 0 1 1.4 1L20 12v4"/><path d="M3 16h18M6.5 16a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM17.5 16a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z"/><path d="M5 12h14"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3.2M12 18.8V22M2 12h3.2M18.8 12H22"/>',
  ruler: '<path d="m3 15 6-6 6 6-6 6-6-6Z"/><path d="m6 12 1.5 1.5M8.5 9.5 10 11M11 7l1.5 1.5"/>',
};
function iconSvg(name) {
  return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.target) + '</svg>';
}

/* Toast lives in scripts/toast.js, shared with the header actions. */

/* ---------------- Shared URL state ---------------- */
const CALC_KEY = 'fov-calculator-search';
function storedSearch() {
  try { return localStorage.getItem(CALC_KEY) || ''; } catch { return ''; }
}
function readStateFromUrl() {
  // The URL wins; otherwise restore the last configuration (or a loaded project).
  const q = new URLSearchParams(window.location.search || storedSearch());
  if (![...q.keys()].length) return null;
  const list = (k) => q.get(k) ? q.get(k).split(',').map(parseFractional).filter(isFinite) : undefined;
  const str = (k) => q.get(k) || undefined;
  return {
    resolution: str('res'),
    pitch: str('pitch'),
    focalLengths: list('fl'),
    targets: q.get('t') ? q.get('t').split(',') : undefined,
    targetSize: str('ts'),
    mode: str('mode'),
    probability: str('p'),
    taskSet: str('tsk'),
    mrtdMethod: str('mm'),
    netd: str('netd'),
    atmosphere: str('atm'),
    visibility: str('vis'),
    dt0: str('dt0'),
    bg: str('bg'),
    chartTarget: str('ct'),
  };
}

function writeStateToUrl(v) {
  const q = new URLSearchParams();
  q.set('res', v.width + 'x' + v.height);
  q.set('pitch', fmtNumber(v.pitch));
  q.set('fl', v.focalLengths.map(fmtNumber).join(','));
  q.set('t', v.targets.map((t) => t.key).join(','));
  const customTarget = v.targets.find((t) => t.key === 'Custom');
  if (customTarget) q.set('ts', fmtNumber(customTarget.cd));
  q.set('mode', v.mode);
  q.set('p', v.probability);
  q.set('tsk', v.taskSet);
  q.set('mm', v.mrtdMethod);
  q.set('netd', fmtNumber(v.netd));
  q.set('atm', getSelectedValue('atmosphere-buttons') || 'stanag-good');
  if ((getSelectedValue('atmosphere-buttons') || '') === 'custom') q.set('vis', document.getElementById('atmosphere-visibility').value);
  q.set('dt0', fmtNumber(v.dt0));
  q.set('bg', fmtNumber(v.bg));
  const ct = document.getElementById('chart-target')?.value;
  if (ct && ct !== 'all') q.set('ct', ct);
  const url = window.location.pathname + '?' + q.toString();
  try { localStorage.setItem(CALC_KEY, '?' + q.toString()); } catch (e) { /* storage unavailable */ }
  try { window.history.replaceState(null, '', url); } catch (e) { /* file:// or history restrictions */ }
}

/* ---------------- Generic helpers ---------------- */
const SEGMENTED_GROUPS = ['resolution-buttons', 'pixel-pitch-buttons', 'criteria-mode-buttons', 'probability-buttons', 'stanag-taskset-buttons', 'atmosphere-buttons', 'mrtd-method-buttons'];

function findButton(groupId, value) {
  const group = document.getElementById(groupId);
  if (!group) return null;
  return Array.from(group.querySelectorAll('button')).find((b) => b.getAttribute('data-value') === value) || null;
}
function syncRoving(group) {
  const buttons = Array.from(group.querySelectorAll('button'));
  const selected = buttons.find((b) => b.classList.contains('selected')) || buttons[0];
  buttons.forEach((b) => { b.tabIndex = b === selected ? 0 : -1; });
}
function selectButton(groupId, value) {
  // Ignore unknown values so a bad URL parameter cannot clear the selection.
  if (!findButton(groupId, value)) return false;
  const group = document.getElementById(groupId);
  group.querySelectorAll('button').forEach((b) => {
    const on = b.getAttribute('data-value') === value;
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  syncRoving(group);
  return true;
}
function initSegmentedKeys() {
  SEGMENTED_GROUPS.forEach((groupId) => {
    const group = document.getElementById(groupId);
    if (!group) return;
    syncRoving(group);
    group.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const buttons = Array.from(group.querySelectorAll('button'));
      const i = buttons.indexOf(document.activeElement);
      if (i === -1) return;
      event.preventDefault();
      let next = i;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (i + 1) % buttons.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      buttons[next].focus();
      buttons[next].click();
    });
  });
}
function showError(inputId, message) {
  const input = document.getElementById(inputId);
  const errorDiv = document.getElementById(inputId + '-error');
  if (input) { input.classList.add('error'); input.classList.remove('valid-input'); }
  if (errorDiv) { errorDiv.textContent = message; errorDiv.classList.add('visible'); }
}
function clearError(inputId) {
  const input = document.getElementById(inputId);
  const errorDiv = document.getElementById(inputId + '-error');
  if (input) { input.classList.remove('error'); input.classList.add('valid-input'); }
  if (errorDiv) errorDiv.classList.remove('visible');
}
function showWarning(message) {
  document.getElementById('result').innerHTML = '<div class="warning">' + message + '</div>';
  ['criteria-content', 'ranges-content', 'report-content', 'method-content', 'chart-content', 'mrtd-plot'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '';
  });
  ['metric-mode', 'metric-atmosphere', 'metric-probability', 'metric-combinations'].forEach((id) => {
    document.getElementById(id).textContent = '—';
  });
  ['metric-mode-sub', 'metric-atmosphere-sub', 'metric-probability-sub', 'metric-combinations-sub'].forEach((id) => {
    document.getElementById(id).textContent = '';
  });
  lastChartData = null;
  lastComputed = null;
  document.getElementById('chart-hint').textContent = '';
  document.getElementById('chart-legend').innerHTML = '';
}

/* ---------------- MRTD table UI ---------------- */
function renderMrtdTables() {
  ['h', 'v'].forEach((axis) => {
    const body = document.getElementById('mrtd-' + axis + '-body');
    const data = axis === 'h' ? mrtdH : mrtdV;
    body.innerHTML = data.map((p, i) =>
      '<tr><td><input type="text" id="mrtd-' + axis + '-nu-' + i + '" value="' + p.nu.toFixed(3) + '" aria-label="MRTD ' + axis + ' frequency ' + i + '"></td>' +
      '<td><input type="text" id="mrtd-' + axis + '-dt-' + i + '" value="' + p.dt.toFixed(4) + '" aria-label="MRTD ' + axis + ' delta T ' + i + '"></td></tr>'
    ).join('');
  });
}
function readMrtdTables() {
  ['h', 'v'].forEach((axis) => {
    const data = axis === 'h' ? mrtdH : mrtdV;
    data.forEach((p, i) => {
      const nuEl = document.getElementById('mrtd-' + axis + '-nu-' + i);
      const dtEl = document.getElementById('mrtd-' + axis + '-dt-' + i);
      if (nuEl) p.nu = parseFractional(nuEl.value);
      if (dtEl) p.dt = parseFractional(dtEl.value);
    });
  });
}
function generateMrtd() {
  const netd = parseFractional(document.getElementById('netd').value);
  if (!isFinite(netd) || netd <= 0) return;
  const pitch = getPitch().value || 12;
  const focal = getFocalLengths()[0] || 35;
  const curves = mrtdCurvesFromNetd(netd, pitch, focal);
  mrtdH = curves.h;
  mrtdV = curves.v;
  renderMrtdTables();
}

/* ---------------- Chips ---------------- */
let initialFocals = null;
let initialTargets = null;

function renderFocalChips() {
  const container = document.getElementById('focal-length-buttons');
  const previous = Array.from(container.querySelectorAll('input:checked')).map((el) => parseFloat(el.value));
  const selectedValues = previous.length ? previous : (initialFocals && initialFocals.length ? initialFocals : [35]);
  const values = FOCAL_LENGTHS.concat(customFocalLengths)
    .filter((v, i, a) => a.indexOf(v) === i)
    .sort((a, b) => a - b);
  container.innerHTML = values.map((v) => {
    const checked = selectedValues.indexOf(v) !== -1;
    return '<label class="chip' + (checked ? ' selected' : '') + '" data-value="' + v + '">' +
      '<input type="checkbox" value="' + v + '"' + (checked ? ' checked' : '') + '>' +
      '<span>' + fmtNumber(v) + ' mm</span>' +
      (customFocalLengths.indexOf(v) !== -1 ? '<button type="button" class="remove" title="Remove" aria-label="Remove ' + fmtNumber(v) + ' mm lens">×</button>' : '') +
      '</label>';
  }).join('');
  initialFocals = null;
}

function renderTargetChips() {
  const container = document.getElementById('target-buttons');
  const selected = initialTargets && initialTargets.length ? initialTargets : ['HumanHeight'];
  container.innerHTML = Object.keys(TARGETS).map((key) => {
    const t = TARGETS[key];
    const checked = selected.indexOf(key) !== -1;
    return '<label class="chip' + (checked ? ' selected' : '') + '" data-value="' + key + '">' +
      '<input type="checkbox" value="' + key + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="ico-wrap">' + iconSvg(t.icon) + '</span><span>' + t.label + '</span></label>';
  }).join('');
  initialTargets = null;
}

/* ---------------- Value collectors ---------------- */
function getResolution() {
  const button = document.querySelector('#resolution-buttons button.selected');
  if (button && button.getAttribute('data-value') !== 'custom') return { value: button.getAttribute('data-value').split('x').map(Number) };
  const raw = document.getElementById('custom-resolution').value;
  if (validateResolution(raw)) return { error: 'Please enter a valid resolution' };
  return { value: raw.replace(/\s+/g, '').split(/[x×]/).map(parseFractional) };
}
function getPitch() {
  const button = document.querySelector('#pixel-pitch-buttons button.selected');
  if (button && button.getAttribute('data-value') !== 'custom') return { value: parseFloat(button.getAttribute('data-value')) };
  const raw = document.getElementById('custom-pixel-pitch').value;
  if (validateRange(raw, 0.1, 100, 'µm')) return { error: 'Please enter a valid pixel pitch' };
  return { value: parseFractional(raw) };
}
function getFocalLengths() {
  return Array.from(document.querySelectorAll('#focal-length-buttons input:checked'))
    .map((el) => parseFloat(el.value)).filter(isFinite).sort((a, b) => a - b);
}
function getTargets() {
  const keys = Array.from(document.querySelectorAll('#target-buttons input:checked')).map((el) => el.value);
  const errorDiv = document.getElementById('target-custom-error');
  errorDiv.classList.remove('visible');
  const targets = [];
  keys.forEach((key) => {
    const t = TARGETS[key];
    if (key === 'Custom') {
      const size = parseFractional(document.getElementById('target-size').value);
      if (!isFinite(size) || size <= 0) {
        errorDiv.textContent = 'Enter a valid critical dimension (decimals or fractions accepted).';
        errorDiv.classList.add('visible');
        return;
      }
      targets.push({ key: 'Custom', label: 'Custom', dim: fmtNumber(size) + ' m', cd: size, icon: 'ruler' });
    } else if (t) {
      targets.push(Object.assign({ key }, t));
    }
  });
  return targets;
}
function getSelectedValue(groupId) {
  const button = document.querySelector('#' + groupId + ' button.selected');
  return button ? button.getAttribute('data-value') : null;
}
function getAtmosphere() {
  const v = getSelectedValue('atmosphere-buttons');
  if (!v || v === 'off') return { sigma: null, label: 'None', stanag: false };
  if (v === 'stanag-good') return { sigma: 0.2, label: 'STANAG good (σ = 0.2 km⁻¹)', stanag: true };
  if (v === 'stanag-limited') return { sigma: 1.0, label: 'STANAG limited (σ = 1.0 km⁻¹)', stanag: true };
  if (v === 'custom') {
    const raw = document.getElementById('atmosphere-visibility').value;
    const err = validateRange(raw, 0.1, 100, 'km');
    if (err) {
      showError('atmosphere-visibility', err);
      return { error: 'Enter a visibility between 0.1 and 100 km, or choose another transmission option.' };
    }
    clearError('atmosphere-visibility');
    const vis = parseFractional(raw);
    return { sigma: 3.912 / vis, label: 'Visibility ' + fmtNumber(vis) + ' km (σ = ' + (3.912 / vis).toFixed(3) + ' km⁻¹)', stanag: false };
  }
  return { sigma: 3.912 / parseFloat(v), label: 'Visibility ' + v + ' km (σ = ' + (3.912 / parseFloat(v)).toFixed(3) + ' km⁻¹)', stanag: false };
}

function getValues() {
  const resolution = getResolution();
  if (resolution.error) return { error: resolution.error };
  const pitch = getPitch();
  if (pitch.error) return { error: pitch.error };
  const focalLengths = getFocalLengths();
  if (!focalLengths.length) return { error: 'Please select at least one lens focal length.' };
  const targets = getTargets();
  if (!targets.length) return { error: 'Please select at least one target.' };
  const mode = getSelectedValue('criteria-mode-buttons') || 'stanag';
  const dt0 = parseFractional(document.getElementById('dt0').value);
  if (!isFinite(dt0) || dt0 <= 0) return { error: 'Please enter a valid ΔT₀ (K).' };
  const bg = parseFractional(document.getElementById('bg-temp').value);
  if (!isFinite(bg) || bg <= 0) return { error: 'Please enter a valid background temperature (K).' };
  const atmosphere = getAtmosphere();
  if (atmosphere.error) return { error: atmosphere.error };
  const netd = parseFractional(document.getElementById('netd').value);
  readMrtdTables();
  const mrtdMethod = getSelectedValue('mrtd-method-buttons') || 'calculated';
  if (mode === 'stanag' && mrtdMethod === 'calculated') {
    if (!isFinite(netd) || netd <= 0) return { error: 'Please enter a valid NETD (K) for calculated MRTD.' };
  } else if (mode === 'stanag') {
    const h = sortedCurve(mrtdH);
    const v = sortedCurve(mrtdV);
    if (h.length < 2 || v.length < 2) return { error: 'Enter at least two valid MRTD points for both horizontal and vertical.' };
    const increasing = (c) => c.every((p, i) => i === 0 || p.dt >= c[i - 1].dt);
    if (!increasing(h) || !increasing(v)) return { error: 'MRTD ΔT values must not decrease as spatial frequency increases. Check the MRTD tables.' };
  }
  return {
    width: resolution.value[0],
    height: resolution.value[1],
    pitch: pitch.value,
    focalLengths,
    targets,
    mode,
    probability: getSelectedValue('probability-buttons') || '50',
    taskSet: getSelectedValue('stanag-taskset-buttons') || 'dri',
    mrtdMethod,
    netd,
    mrtdH,
    mrtdV,
    atmosphere,
    sigma: atmosphere.sigma,
    dt0,
    bg,
  };
}

/* ---------------- Summary / chart ---------------- */
function updateSummary(v, rows, isStanag, sigma) {
  document.getElementById('metric-mode').textContent = isStanag ? 'STANAG 4347' : 'Johnson legacy';
  document.getElementById('metric-mode-sub').textContent = isStanag ? '1 / 3 / 6 line pairs @50%' : '1 / 4 / 6.4 line pairs @50%';
  document.getElementById('metric-atmosphere').textContent = sigma === null ? 'None' : (v.atmosphere.stanag ? (sigma === 0.2 ? 'Good' : 'Limited') : 'Custom');
  document.getElementById('metric-atmosphere-sub').textContent = sigma === null ? 'geometric only' : 'σ = ' + sigma.toFixed(3) + ' km⁻¹';
  document.getElementById('metric-probability').textContent = v.probability + '%';
  document.getElementById('metric-probability-sub').textContent = v.probability === '50' ? (isStanag ? 'official STANAG value' : 'Johnson baseline') : 'non-STANAG extension';
  document.getElementById('metric-combinations').textContent = String(rows.length);
  document.getElementById('metric-combinations-sub').textContent = v.targets.length + ' targets × ' + v.focalLengths.length + ' lenses × ' + (v.taskSet === 'dori' ? 4 : 3) + ' tasks';
}

function populateChartControls(v) {
  const targetSel = document.getElementById('chart-target');
  const prev = targetSel.value || 'all';
  targetSel.innerHTML = '<option value="all">All targets</option>' + v.targets.map((t, i) =>
    '<option value="' + i + '">' + t.label + '</option>'
  ).join('');
  const has = (val) => Array.from(targetSel.options).some((o) => o.value === val);
  targetSel.value = has(prev) ? prev : 'all';
  if (initialChartTarget !== null) {
    if (has(initialChartTarget)) targetSel.value = initialChartTarget;
    initialChartTarget = null;
  }
}

/** Range overview: one panel per target (or the chosen one), a group per task, a bar per lens, one shared km scale. */
function renderChart() {
  if (!lastChartData) return;
  const { rows, v, prob, tasks } = lastChartData;
  const targetSel = document.getElementById('chart-target');
  const choice = targetSel.value || 'all';
  const shown = choice === 'all' ? v.targets : [v.targets[parseInt(choice, 10)] || v.targets[0]];
  const keys = { '50': 'r50', '70': 'r70', '90': 'r90' };
  const focals = v.focalLengths;
  const colors = ['#4f8cff', '#22d3ee', '#a78bfa', '#f5b544', '#34d399', '#f472b6', '#facc15', '#60a5fa', '#fb7185'];
  const W = 720; const left = 132; const right = 96; const barH = 12; const barGap = 3;
  const groupH = 20 + focals.length * (barH + barGap) + 6;
  const headH = shown.length > 1 ? 26 : 0;
  const panelH = headH + tasks.length * groupH + 8;
  const top = 18;
  const H = top + shown.length * panelH + 26;
  const usable = W - left - right;
  const valueOf = (target, f, task) => {
    const row = rows.find((r) => r.target === target && r.f === f && r.task === task);
    return row ? row[keys[prob]] : NaN;
  };

  let max = 0;
  shown.forEach((t) => focals.forEach((f) => tasks.forEach((task) => {
    const value = valueOf(t, f, task);
    if (isFinite(value) && value > max) max = value;
  })));

  const label = (shown.length > 1 ? 'D/R/I range comparison for all selected targets and lenses' : 'D/R/I range comparison for ' + shown[0].label + ' and all selected lenses') + ' at ' + prob + '% probability';
  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + label + '">';
  [0, max / 2, max].forEach((tick) => {
    const x = left + (max > 0 ? (tick / max) * usable : 0);
    svg += '<line x1="' + x + '" y1="' + (top - 6) + '" x2="' + x + '" y2="' + (H - 24) + '" stroke="var(--border)" stroke-dasharray="3 4"/>';
    svg += '<text x="' + x + '" y="' + (H - 8) + '" fill="var(--muted)" font-size="11" text-anchor="middle">' +
      (max > 0 ? tick.toFixed(2) + ' km' : '—') + '</text>';
  });

  shown.forEach((t, pi) => {
    const pTop = top + pi * panelH;
    if (shown.length > 1) {
      if (pi > 0) svg += '<line x1="12" y1="' + (pTop - 4) + '" x2="' + (W - 12) + '" y2="' + (pTop - 4) + '" stroke="var(--border-strong)"/>';
      svg += '<text x="12" y="' + (pTop + 14) + '" fill="var(--text)" font-size="12.5" font-weight="700">' + t.label +
        '<tspan fill="var(--muted)" font-weight="400" font-size="11"> · CD ' + t.cd.toFixed(2) + ' m</tspan></text>';
    }
    tasks.forEach((task, ti) => {
      const gTop = pTop + headH + ti * groupH;
      svg += '<text x="' + left + '" y="' + (gTop + 10) + '" fill="var(--text-soft)" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">' +
        task.task.toUpperCase() + '</text>';
      focals.forEach((f, fi) => {
        const value = valueOf(t, f, task);
        const y = gTop + 16 + fi * (barH + barGap);
        const c = colors[fi % colors.length];
        const w = (isFinite(value) && max > 0) ? Math.max(2, (value / max) * usable) : 0;
        svg += '<rect x="' + left + '" y="' + y + '" width="' + usable + '" height="' + barH + '" rx="4" fill="var(--surface-3)" opacity="0.7"/>';
        svg += '<rect class="ov-bar" x="' + left + '" y="' + y + '" width="' + w + '" height="' + barH + '" rx="4" fill="' + c + '"><title>' +
          t.label + ' · ' + task.task + ' · ' + fmtNumber(f) + ' mm: ' + (isFinite(value) ? fmtKm(value) : '—') + '</title></rect>';
        svg += '<text x="' + (left - 8) + '" y="' + (y + barH - 2) + '" fill="var(--muted)" font-size="9.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + fmtNumber(f) + ' mm</text>';
        svg += '<text x="' + (left + w + 7) + '" y="' + (y + barH - 2) + '" fill="var(--text)" font-size="10" font-weight="600" font-family="JetBrains Mono, monospace">' +
          (isFinite(value) ? fmtKm(value) : '—') + '</text>';
      });
    });
  });
  svg += '</svg>';
  document.getElementById('chart-content').innerHTML = svg;
  document.getElementById('chart-legend').innerHTML = focals.map((f, i) =>
    '<span><i style="background:' + colors[i % colors.length] + '"></i>' + fmtNumber(f) + ' mm</span>'
  ).join('');
  document.getElementById('chart-hint').textContent =
    (shown.length > 1 ? shown.length + ' targets · ' : '') +
    (v.mode === 'stanag' && v.mrtdMethod !== 'calculated'
      ? 'Measured MRTD is fixed for one system, so STANAG ranges do not change with focal length. Switch MRTD method to Calculated to model a separate curve per lens.'
      : v.mode === 'stanag'
        ? 'Calculated MRTD is modelled per lens from NETD and sampling MTF, so each bar reflects that lens. Annex A/B intersection math is unchanged.'
        : 'Johnson legacy ranges scale with IFOV, so each selected lens produces a different range.');
}

/* ---------------- MRTD curve plot (log–log) ---------------- */
function renderMrtdPlot(hCurve, vCurve) {
  const el = document.getElementById('mrtd-plot');
  if (!el) return;
  const h = sortedCurve(hCurve || []);
  const v = sortedCurve(vCurve || []);
  if (h.length < 2 || v.length < 2) { el.innerHTML = ''; return; }
  const W = 560; const H = 240; const L = 48; const R = 14; const T = 16; const B = 34;
  const all = h.concat(v);
  const xs = all.map((p) => p.nu); const ys = all.map((p) => p.dt);
  const x0 = Math.min(...xs) * 0.8, x1 = Math.max(...xs) * 1.25;
  const y0 = Math.min(...ys) * 0.8, y1 = Math.max(...ys) * 1.25;
  const lx = (x) => L + ((Math.log(x) - Math.log(x0)) / (Math.log(x1) - Math.log(x0))) * (W - L - R);
  const ly = (y) => T + (1 - (Math.log(y) - Math.log(y0)) / (Math.log(y1) - Math.log(y0))) * (H - T - B);
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const xv = Math.exp(Math.log(x0) + t * (Math.log(x1) - Math.log(x0)));
    const yv = Math.exp(Math.log(y0) + t * (Math.log(y1) - Math.log(y0)));
    g += '<line x1="' + lx(xv) + '" y1="' + T + '" x2="' + lx(xv) + '" y2="' + (H - B) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<line x1="' + L + '" y1="' + ly(yv) + '" x2="' + (W - R) + '" y2="' + ly(yv) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<text x="' + lx(xv) + '" y="' + (H - B + 16) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + xv.toFixed(2) + '</text>';
    g += '<text x="' + (L - 7) + '" y="' + (ly(yv) + 3) + '" fill="var(--muted)" font-size="9.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + yv.toFixed(3) + '</text>';
  }
  const line = (curve, color) => '<polyline fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" points="' +
    curve.map((p) => lx(p.nu).toFixed(1) + ',' + ly(p.dt).toFixed(1)).join(' ') + '"/>' +
    curve.map((p) => '<circle cx="' + lx(p.nu) + '" cy="' + ly(p.dt) + '" r="2.6" fill="' + color + '"/>').join('');
  const svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="MRTD curves, horizontal and vertical">' + g +
    line(h, 'var(--accent-2)') + line(v, 'var(--accent)') +
    '<text x="' + (W / 2) + '" y="' + (H - 4) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">ΔT (K) vs spatial frequency ν (mrad⁻¹) · log–log</text>' +
    '</svg>' +
    '<div class="chart-legend"><span><i style="background:var(--accent-2)"></i>MRTD H</span><span><i style="background:var(--accent)"></i>MRTD V</span></div>';
  el.innerHTML = svg;
}

function initSteppers() {
  document.querySelectorAll('[data-step-target]').forEach((button) => {
    button.addEventListener('click', function () {
      const id = this.getAttribute('data-step-target');
      const input = document.getElementById(id);
      const step = parseFloat(this.getAttribute('data-step'));
      const current = parseFractional(input.value);
      const base = isFinite(current) ? current : 0;
      const next = Math.round((base + (this.textContent.trim() === '+' ? step : -step)) * 10000) / 10000;
      input.value = next < 0 ? '0' : String(next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
}

/* ---------------- Calculation & rendering ---------------- */
function recalculate() {
  const v = getValues();
  if (v.error) { showWarning(v.error); return; }

  const result = compute(v);
  lastComputed = result;
  const { optics, tasks, rows, stanagReport, isStanag, prob, sigma } = result;
  const px = (t, p) => t['lp' + p] * 2;
  const focusCls = (p) => (p === prob ? ' class="focus-col"' : '');

  /* ---- FOV table ---- */
  let fovHtml = '<div class="table-wrap" tabindex="0"><table class="data"><thead><tr>' +
    '<th>Focal length</th><th>H FOV</th><th>V FOV</th><th>Diagonal FOV</th>' +
    '<th>IFOV (µrad)</th><th>IFOV (mrad)</th><th>Spatial freq.</th></tr></thead><tbody>';
  optics.forEach((o) => {
    fovHtml += '<tr><td>' + fmtNumber(o.f) + ' mm</td>' +
      '<td>' + o.hFov.toFixed(2) + '°</td><td>' + o.vFov.toFixed(2) + '°</td><td>' + o.dFov.toFixed(2) + '°</td>' +
      '<td>' + o.ifovUrad.toFixed(2) + '</td><td>' + o.ifovMrad.toFixed(3) + '</td><td>' + o.cyPerMrad.toFixed(3) + ' cy/mrad</td></tr>';
  });
  fovHtml += '</tbody></table></div>';
  document.getElementById('result').innerHTML = fovHtml;

  /* ---- MRTD summary + plot ---- */
  const firstCurves = result.curvesForFocal(v.focalLengths[0]);
  renderMrtdPlot(firstCurves.h, firstCurves.v);
  document.getElementById('mrtd-summary').textContent = isStanag
    ? (v.mrtdMethod === 'calculated'
        ? 'Calculated MRTD is modelled separately for each lens from NETD and sampling MTF. '
        : 'Measured MRTD curves apply to one system, so STANAG ranges are lens-independent. ') +
      'MRTDav at ' + fmtNumber(v.focalLengths[0]) + ' mm: ' + (isFinite(result.mrtdSummary.mrtdAt1) ? result.mrtdSummary.mrtdAt1.toFixed(4) : '—') +
      ' K at 1 cy/mrad · SRFav(0.1 K) = ' + (isFinite(result.mrtdSummary.srfAt01) ? result.mrtdSummary.srfAt01.toFixed(3) : '—') + ' cy/mrad.'
    : 'MRTD data is used only in STANAG mode.';

  /* ---- Criteria (once) ---- */
  let criteriaHtml = '<div class="table-wrap" tabindex="0"><table class="data compact"><thead><tr>' +
    '<th>Task</th><th' + focusCls('50') + '>50%</th><th' + focusCls('70') + '>70% <span class="extension">ext.</span></th>' +
    '<th' + focusCls('90') + '>90% <span class="extension">ext.</span></th></tr></thead><tbody>';
  tasks.forEach((t) => {
    const cell = (p) => fmtPx(t['lp' + p]) + ' <span class="tiny">lp → ' + fmtPx(px(t, p)) + ' px</span>';
    criteriaHtml += '<tr><td>' + t.task + '<br><span class="dim">' + t.desc + '</span></td>' +
      '<td' + focusCls('50') + '>' + cell('50') + '</td>' +
      '<td' + focusCls('70') + '>' + cell('70') + '</td>' +
      '<td' + focusCls('90') + '>' + cell('90') + '</td></tr>';
  });
  criteriaHtml += '</tbody></table></div>';
  criteriaHtml += '<p class="hint">' + (isStanag
    ? 'STANAG 4347 Ed.1 para 6: 1 / 3 / 6 line pairs per target at 50% probability (reference target 2.3 × 2.3 m).'
    : 'Johnson legacy values retained from the original calculator: 1 / 4 / 6.4 line pairs at 50%.') +
    (v.taskSet === 'dori' ? ' Orientation is a non-STANAG extension.' : '') + '</p>';
  document.getElementById('criteria-content').innerHTML = criteriaHtml;

  /* ---- Consolidation range table ---- */
  let rangeHtml = '<div class="table-wrap" tabindex="0"><table class="data compact"><thead><tr>' +
    '<th>Target</th><th>Focal</th>' +
    tasks.map((t) => '<th>' + t.task + ' <span class="tiny">50/70/90%</span></th>').join('') +
    '<th' + focusCls(prob) + '>τ @ ' + prob + '% <span class="tiny">' + tasks.map((t) => t.task.charAt(0)).join('/') + '</span></th></tr></thead><tbody>';
  v.targets.forEach((t) => {
    v.focalLengths.forEach((f, fi) => {
      const o = optics.find((x) => x.f === f);
      const cell = (task) => ['50', '70', '90'].map((p) => {
        const r = rangeFor(t, task, p, o);
        return '<span' + (p === prob ? ' class="focus-val"' : '') + '>' + fmtKm(r) + '</span>';
      }).join('<span class="sep">/</span>');
      const tauCell = tasks.map((task) => {
        const r = rangeFor(t, task, prob, o);
        return (sigma !== null && isFinite(r)) ? Math.exp(-sigma * r).toFixed(2) : '—';
      }).join('<span class="sep">/</span>');
      let row = fi === 0
        ? '<td class="rowspan-cell" rowspan="' + v.focalLengths.length + '">' + t.label +
          '<br><span class="dim">' + t.dim + ' · CD ' + t.cd.toFixed(2) + ' m</span></td>'
        : '';
      row += '<td>' + fmtNumber(f) + ' mm</td>';
      tasks.forEach((task) => { row += '<td>' + cell(task) + '</td>'; });
      row += '<td' + focusCls(prob) + '>' + tauCell + '</td>';
      rangeHtml += '<tr>' + row + '</tr>';
    });
  });
  rangeHtml += '</tbody></table></div>';
  rangeHtml += '<p class="hint">' + (v.targets.length * v.focalLengths.length) +
    ' rows · each cell: 50% / 70% / 90% range (km, or m below 1 km) · highlighted value = selected probability · τ = exp(−σ·R) at the selected probability, in task order.' +
    (isStanag ? '' : ' Johnson legacy ranges are purely geometric: the atmosphere does not shorten them, τ is shown for reference only.') + '</p>';
  document.getElementById('ranges-content').innerHTML = rangeHtml;

  /* Range lookup matching the engine exactly */
  function rangeFor(target, task, p, o) {
    const row = rows.find((r) => r.target === target && r.f === o.f && r.task === task);
    return row ? row['r' + p] : NaN;
  }

  updateSummary(v, rows, isStanag, sigma);
  lastChartData = { rows, v, prob, tasks };
  populateChartControls(v);
  renderChart();

  /* ---- STANAG report card ---- */
  const reportFocal = optics[0];
  const refTarget = TARGETS.Stanag;
  const reportHtml = '<div class="report-grid">' +
    '<div class="report-item"><div class="k">Nominal static detection range</div><div class="v big">' + fmtKm(stanagReport.detection) + '</div></div>' +
    '<div class="report-item"><div class="k">Nominal static recognition range</div><div class="v big">' + fmtKm(stanagReport.recognition) + '</div></div>' +
    '<div class="report-item"><div class="k">Nominal static identification range</div><div class="v big">' + fmtKm(stanagReport.identification) + '</div></div>' +
    '<div class="report-item"><div class="k">Transmission condition</div><div class="v">' + v.atmosphere.label + '</div></div>' +
    '<div class="report-item"><div class="k">Field of view (' + fmtNumber(reportFocal.f) + ' mm)</div><div class="v">' + reportFocal.hFov.toFixed(2) + '° × ' + reportFocal.vFov.toFixed(2) + '°</div></div>' +
    '<div class="report-item"><div class="k">IFOV / spatial frequency</div><div class="v">' + reportFocal.ifovMrad.toFixed(3) + ' mrad / ' + reportFocal.cyPerMrad.toFixed(3) + ' cy/mrad</div></div>' +
    '<div class="report-item"><div class="k">MRTD method</div><div class="v">' + v.mrtdMethod + '</div></div>' +
    '<div class="report-item"><div class="k">Reference target / ΔT₀</div><div class="v">' + refTarget.dim + ' · ' + fmtNumber(v.dt0) + ' K @ ' + fmtNumber(v.bg) + ' K</div></div>' +
    '</div>' +
    '<p class="hint">Ranges above always use the official 50% STANAG criteria (1/3/6 line pairs), the standard 2.3 × 2.3 m target and the selected transmission condition. The table above uses your chosen targets, focal lengths and criteria model.</p>';
  document.getElementById('report-content').innerHTML = reportHtml;

  /* ---- Show working: first lens, first target, detection ---- */
  {
    const o = optics[0];
    const t = v.targets[0];
    const task = tasks[0];
    const lpSel = task['lp' + prob];
    const geo = t.cd / (2 * lpSel * o.ifovRad) / 1000;
    const rDet = stanagReport.detection;
    const f = (x, d) => formatNumber(x, d);
    explain([
      [f(v.pitch, 2) + ' µm / ' + f(o.f, 1) + ' mm', f(o.ifovMrad, 4) + ' mrad'],
      ['2 × atan(' + v.width + ' × ' + f(v.pitch, 2) + ' µm / (2 × ' + f(o.f, 1) + ' mm))', f(o.hFov, 2) + '°'],
      ['1 × ' + f(rDet, 3) + ' km / 2.3 m (STANAG detection range)', f(rDet / 2.3, 3) + ' cy/mrad'],
      [f(t.cd, 2) + ' m / (2 × ' + f(lpSel, 2) + ' lp × ' + f(o.ifovMrad, 4) + ' mrad) · ' + t.label + ', ' + task.task + ' @ ' + prob + '%', f(geo, 3) + ' km'],
      ['ΔT₀ = ' + f(v.dt0, 2) + ' K, σ = ' + (sigma === null ? '0' : f(sigma, 3)) + ' km⁻¹, n = 1 lp, H = 2.3 m, ' + v.mrtdMethod + ' MRTD', Number.isFinite(rDet) ? f(rDet, 3) + ' km' : 'beyond 500 km'],
      [sigma === null ? 'no atmosphere selected' : 'e^(−' + f(sigma, 3) + ' × ' + f(rDet, 3) + ')', sigma === null ? '1' : f(Math.exp(-sigma * rDet), 4)],
    ]);
  }

  lastValues = v;
  analysisListeners.forEach((cb) => cb());

  /* ---- Method / reference ---- */
  document.getElementById('method-content').innerHTML = methodHtml();
  document.getElementById('method-content').insertAdjacentHTML('beforeend',
    '<p><a href="' + BASE + 'method/">Read the full method, assumptions and references →</a></p>');

  /* ---- Keep the URL in sync so the configuration can be shared ---- */
  writeStateToUrl(v);
}

function csvEscape(value) {
  const s = String(value);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function buildCsv() {
  if (!lastComputed) return '';
  const head = ['Target', 'Critical dimension (m)', 'Focal length (mm)', 'Task', 'R50 (km)', 'R70 (km)', 'R90 (km)', 'Tau at focus'];
  const lines = [head.join(',')];
  lastComputed.rows.forEach((r) => {
    lines.push([
      csvEscape(r.target.label),
      r.target.cd,
      fmtNumber(r.f),
      r.task.task,
      isFinite(r.r50) ? r.r50.toFixed(4) : 'inf',
      isFinite(r.r70) ? r.r70.toFixed(4) : 'inf',
      isFinite(r.r90) ? r.r90.toFixed(4) : 'inf',
      r.tau === null ? '' : r.tau.toFixed(4),
    ].join(','));
  });
  return lines.join('\r\n');
}

function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function methodHtml() {
  return '<h4>STANAG 4347 (Ed. 1), 18 July 1995 — scope</h4>' +
    '<p>Standardised criteria for nominal static range performance of thermal imaging systems against ground targets seen from the surface or slightly elevated positions. Static task: target in the field of view, no search, unlimited observer time. Valid where the MRTD concept is defined (properly sampled systems). Spectral bands 3–5 µm or 8–14 µm, or parts thereof.</p>' +
    '<h4>Standard conditions (para 6)</h4>' +
    '<p>Target size 2.3 × 2.3 m · ΔT₀ = 2 K between target and background, related to a 288 K black body · atmospheric transmission τ(R) = e<sup>−σR</sup> (R in km) with σ = 0.2 km⁻¹ (good) or 1.0 km⁻¹ (limited) · resolution criteria at 50% probability: detection 1, recognition 3, identification 6 line pairs per target.</p>' +
    '<h4>Annex A — performance procedure</h4>' +
    '<div class="formula">R<sub>det</sub> = H·ν / 1   ·   R<sub>rec</sub> = H·ν / 3   ·   R<sub>id</sub> = H·ν / 6\nΔT(R) = ΔT₀ · e<sup>−σR</sup>\nH = target critical dimension (m), ν = spatial frequency (cycles/mrad)</div>' +
    '<p>Nominal ranges are the intersections of ΔT(R) with the transformed average-MRTD function. The calculator solves this intersection numerically by bisection.</p>' +
    '<h4>Annex B — average MRTD</h4>' +
    '<div class="formula">SRF<sub>h</sub>(ΔT), SRF<sub>v</sub>(ΔT) = inverses of MRTD<sub>h</sub>, MRTD<sub>v</sub>\nSRF<sub>av</sub>(ΔT) = √[ SRF<sub>h</sub>(ΔT) · SRF<sub>v</sub>(ΔT) ]</div>' +
    '<p>MRTD<sub>av</sub> is the inverse of SRF<sub>av</sub>; log–log interpolation is used between entered data points.</p>' +
    '<h4>Reporting (para 4)</h4>' +
    '<p>Nominal static D / R / I ranges in kilometres, each with transmission condition and field of view, and the method used to obtain MRTD (measured or calculated).</p>' +
    '<p class="note">70% and 90% values are non-STANAG extensions using typical target-transfer-probability scaling (×1.25, ×1.56). Johnson legacy mode uses the original 1/4/6.4 line-pair values and geometric range R = H/(n·IFOV). This tool does not replace full MRTD measurement or spectral atmospheric modelling.</p>';
}

function updateCriteriaHint() {
  const isStanag = (getSelectedValue('criteria-mode-buttons') || 'stanag') === 'stanag';
  document.getElementById('criteria-hint').textContent = isStanag
    ? 'STANAG 4347: 1 / 3 / 6 line pairs per target at 50%'
    : 'Johnson legacy: 1 / 4 / 6.4 line pairs per target at 50%';
  document.getElementById('probability-hint').textContent = isStanag
    ? 'STANAG specifies 50%; 70% and 90% are non-STANAG TTPF extensions.'
    : 'Johnson probabilities from typical TTPF scaling (×1.25, ×1.56).';
}

/* ---------------- Apply shared state ---------------- */
function applyUrlState(s) {
  if (!s) return;
  if (s.resolution) {
    if (findButton('resolution-buttons', s.resolution)) selectButton('resolution-buttons', s.resolution);
    else {
      selectButton('resolution-buttons', 'custom');
      document.getElementById('resolution-input-group').classList.add('visible');
      document.getElementById('custom-resolution').value = s.resolution;
    }
  }
  if (s.pitch) {
    if (findButton('pixel-pitch-buttons', s.pitch)) selectButton('pixel-pitch-buttons', s.pitch);
    else {
      selectButton('pixel-pitch-buttons', 'custom');
      document.getElementById('pixel-pitch-input-group').classList.add('visible');
      document.getElementById('custom-pixel-pitch').value = s.pitch;
    }
  }
  if (s.focalLengths && s.focalLengths.length) {
    initialFocals = s.focalLengths;
    s.focalLengths.forEach((val) => { if (!FOCAL_LENGTHS.includes(val) && !customFocalLengths.includes(val)) customFocalLengths.push(val); });
  }
  if (s.targets && s.targets.length) initialTargets = s.targets;
  if (s.targetSize) document.getElementById('target-size').value = s.targetSize;
  if (s.mode) selectButton('criteria-mode-buttons', s.mode);
  if (s.probability) selectButton('probability-buttons', s.probability);
  if (s.taskSet) selectButton('stanag-taskset-buttons', s.taskSet);
  if (s.mrtdMethod) selectButton('mrtd-method-buttons', s.mrtdMethod);
  if (s.netd) document.getElementById('netd').value = s.netd;
  if (s.dt0) document.getElementById('dt0').value = s.dt0;
  if (s.bg) document.getElementById('bg-temp').value = s.bg;
  if (s.atmosphere) {
    if (findButton('atmosphere-buttons', s.atmosphere)) selectButton('atmosphere-buttons', s.atmosphere);
    if (s.atmosphere === 'custom') {
      document.getElementById('atmosphere-custom-group').classList.add('visible');
      if (s.visibility) document.getElementById('atmosphere-visibility').value = s.visibility;
    }
  }
  if (s.chartTarget !== undefined) initialChartTarget = s.chartTarget;
}

function initSegmentedAria() {
  SEGMENTED_GROUPS.forEach((groupId) => {
    const group = document.getElementById(groupId);
    group.setAttribute('role', 'group');
    group.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', b.classList.contains('selected') ? 'true' : 'false');
    });
  });
}


/* ---------------- Engineering analysis adapter ----------------
   Pure model: re-runs compute() for the first lens and first target with
   some inputs overridden (well under a millisecond per evaluation). */
function analysisOutputs(res, v) {
  const t = v.targets[0];
  const o = res.optics[0];
  const rowsFor = res.rows.filter((r) => r.target === res.input.targets[0] && r.f === o.f);
  const p = v.probability;
  return [
    { name: 'STANAG detection range (km)', value: res.stanagReport.detection, display: fmtKm(res.stanagReport.detection) },
    { name: 'STANAG recognition range (km)', value: res.stanagReport.recognition, display: fmtKm(res.stanagReport.recognition) },
    { name: 'STANAG identification range (km)', value: res.stanagReport.identification, display: fmtKm(res.stanagReport.identification) },
    ...rowsFor.map((r) => ({ name: r.task.task + ' range · ' + t.label + ' @ ' + p + '% (km)', value: r['r' + p], display: fmtKm(r['r' + p]) })),
    { name: 'Horizontal FOV (°)', value: o.hFov, display: o.hFov.toFixed(2) + '°' },
    { name: 'IFOV (mrad)', value: o.ifovMrad, display: o.ifovMrad.toFixed(4) + ' mrad' },
  ];
}

function withOverrides(v, ov) {
  const next = { ...v, focalLengths: [ov.focal ?? v.focalLengths[0]], targets: [{ ...v.targets[0], cd: ov.cd ?? v.targets[0].cd }] };
  if (ov.pitch != null) next.pitch = ov.pitch;
  if (ov.width != null) next.width = Math.max(1, Math.round(ov.width));
  if (ov.netd != null) next.netd = ov.netd;
  if (ov.dt0 != null) next.dt0 = ov.dt0;
  if (ov.sigma != null) next.sigma = ov.sigma;
  return next;
}

const calcAdapter = {
  key: '',
  inputs() {
    const v = lastValues;
    if (!v) return [];
    const list = [
      { id: 'pitch', label: 'Detector pitch (µm)', value: v.pitch, min: 0.1, max: 100 },
      { id: 'focal', label: 'Focal length, first lens (mm)', value: v.focalLengths[0], min: 0.1, max: 3000 },
      { id: 'cd', label: 'Target size, ' + v.targets[0].label + ' (m)', value: v.targets[0].cd, min: 0.01 },
      { id: 'dt0', label: 'ΔT₀ (K)', value: v.dt0, min: 0.001 },
    ];
    if (v.mode === 'stanag' && v.mrtdMethod === 'calculated') list.push({ id: 'netd', label: 'NETD (K)', value: v.netd, min: 0.0001, max: 10 });
    if (v.sigma !== null && v.sigma > 0) list.push({ id: 'sigma', label: 'Extinction σ (km⁻¹)', value: v.sigma, min: 0 });
    list.push({ id: 'width', label: 'Array width (px)', value: v.width, min: 1, max: 10000 });
    return list;
  },
  outputs() {
    return lastComputed && lastValues ? analysisOutputs(lastComputed, lastValues) : [];
  },
  evaluate(ov) {
    const v = withOverrides(lastValues, ov);
    return analysisOutputs(compute(v), v).map((o) => o.value);
  },
  apply(ov) {
    if (ov.pitch != null) {
      selectButton('pixel-pitch-buttons', 'custom');
      document.getElementById('pixel-pitch-input-group').classList.add('visible');
      document.getElementById('custom-pixel-pitch').value = fmtNumber(ov.pitch);
    }
    if (ov.focal != null) {
      const value = Math.round(ov.focal * 1000) / 1000;
      document.querySelectorAll('#focal-length-buttons input[type="checkbox"]').forEach((el) => { el.checked = false; });
      if (!FOCAL_LENGTHS.includes(value) && !customFocalLengths.includes(value)) customFocalLengths.push(value);
      initialFocals = [value];
      renderFocalChips();
    }
    if (ov.cd != null) {
      initialTargets = ['Custom'];
      document.getElementById('target-size').value = fmtNumber(ov.cd);
      renderTargetChips();
    }
    if (ov.netd != null) document.getElementById('netd').value = fmtNumber(ov.netd);
    if (ov.dt0 != null) document.getElementById('dt0').value = fmtNumber(ov.dt0);
    if (ov.sigma != null && ov.sigma > 0) {
      selectButton('atmosphere-buttons', 'custom');
      document.getElementById('atmosphere-custom-group').classList.add('visible');
      document.getElementById('atmosphere-visibility').value = fmtNumber(3.912 / ov.sigma);
    }
    if (ov.width != null) {
      selectButton('resolution-buttons', 'custom');
      document.getElementById('resolution-input-group').classList.add('visible');
      document.getElementById('custom-resolution').value = Math.round(ov.width) + 'x' + lastValues.height;
    }
    if (ov.netd != null && (getSelectedValue('mrtd-method-buttons') || 'calculated') === 'calculated') generateMrtd();
    recalculate();
  },
  card(i) {
    return i < 3 ? document.querySelectorAll('#report-content .report-item')[i] ?? null : null;
  },
  subscribe(cb) { analysisListeners.push(cb); },
  snapshot() {
    // Inputs may be invalid right now (results cleared): skip this snapshot.
    if (!lastComputed || !lastValues) return null;
    const v = lastValues;
    const o0 = lastComputed.optics[0];
    return {
      title: 'EO/IR range performance (STANAG 4347)',
      system: null,
      inputs: [
        { name: 'Array resolution', value: v.width + '×' + v.height, unit: 'px' },
        { name: 'Detector pitch', value: String(v.pitch), unit: 'µm' },
        { name: 'Focal lengths', value: v.focalLengths.join(', '), unit: 'mm' },
        { name: 'Criteria', value: v.mode === 'stanag' ? 'STANAG 4347' : 'Johnson legacy', unit: '' },
        { name: 'MRTD method', value: v.mrtdMethod + (v.mrtdMethod === 'calculated' ? ' (NETD ' + v.netd + ' K)' : ''), unit: '' },
        { name: 'Transmission', value: v.atmosphere.label, unit: '' },
        { name: 'ΔT₀ / background', value: v.dt0 + ' K / ' + v.bg + ' K', unit: '' },
      ],
      results: [{ name: 'FOV (' + o0.f + ' mm)', value: o0.hFov.toFixed(2) + '° × ' + o0.vFov.toFixed(2) + '°' }]
        .concat(analysisOutputs(lastComputed, v).slice(0, 3).map((x) => ({ name: x.name.replace(' (km)', ''), value: x.display }))),
    };
  },
};

/* ---------------- Event wiring ---------------- */
function init() {
  const urlState = readStateFromUrl();
  applyUrlState(urlState);

  SEGMENTED_GROUPS.forEach((groupId) => {
    document.getElementById(groupId).addEventListener('click', (event) => {
      if (event.target.tagName === 'BUTTON') {
        const value = event.target.getAttribute('data-value');
        selectButton(groupId, value);
        if (groupId === 'atmosphere-buttons') document.getElementById('atmosphere-custom-group').classList.toggle('visible', value === 'custom');
        if (groupId === 'resolution-buttons') document.getElementById('resolution-input-group').classList.toggle('visible', value === 'custom');
        if (groupId === 'pixel-pitch-buttons') document.getElementById('pixel-pitch-input-group').classList.toggle('visible', value === 'custom');
        if (groupId === 'probability-buttons' || groupId === 'criteria-mode-buttons') updateCriteriaHint();
        recalculate();
      }
    });
  });

  document.getElementById('custom-resolution').addEventListener('input', function () {
    const err = validateResolution(this.value);
    if (err) showError('custom-resolution', err); else clearError('custom-resolution');
    recalculate();
  });
  document.getElementById('custom-pixel-pitch').addEventListener('input', function () {
    const err = validateRange(this.value, 0.1, 100, 'µm');
    if (err) showError('custom-pixel-pitch', err); else clearError('custom-pixel-pitch');
    recalculate();
  });

  const focalContainer = document.getElementById('focal-length-buttons');
  focalContainer.addEventListener('change', (event) => {
    if (event.target.type === 'checkbox') {
      event.target.closest('.chip').classList.toggle('selected', event.target.checked);
      recalculate();
    }
  });
  focalContainer.addEventListener('click', (event) => {
    if (event.target.classList.contains('remove')) {
      event.preventDefault();
      const chip = event.target.closest('.chip');
      const value = parseFloat(chip.getAttribute('data-value'));
      const idx = customFocalLengths.indexOf(value);
      if (idx !== -1) customFocalLengths.splice(idx, 1);
      renderFocalChips();
      recalculate();
    }
  });
  document.getElementById('fl-all').addEventListener('click', () => {
    focalContainer.querySelectorAll('input[type="checkbox"]').forEach((el) => {
      el.checked = true;
      el.closest('.chip').classList.add('selected');
    });
    recalculate();
  });
  document.getElementById('fl-none').addEventListener('click', () => {
    focalContainer.querySelectorAll('input[type="checkbox"]').forEach((el) => {
      el.checked = false;
      el.closest('.chip').classList.remove('selected');
    });
    recalculate();
  });
  document.getElementById('add-focal-length').addEventListener('click', () => {
    const input = document.getElementById('custom-focal-length');
    const err = validateRange(input.value, 0.1, 3000, 'mm');
    if (err) { showError('custom-focal-length', err); return; }
    clearError('custom-focal-length');
    const value = Math.round(parseFractional(input.value) * 1000) / 1000;
    const existing = FOCAL_LENGTHS.concat(customFocalLengths).find((x) => Math.abs(x - value) < 1e-9);
    if (existing === undefined) { customFocalLengths.push(value); renderFocalChips(); }
    const chip = Array.from(focalContainer.querySelectorAll('.chip')).find((c) => Math.abs(parseFloat(c.getAttribute('data-value')) - value) < 1e-9);
    if (chip) { chip.querySelector('input').checked = true; chip.classList.add('selected'); }
    input.value = '';
    recalculate();
  });

  document.getElementById('target-buttons').addEventListener('change', (event) => {
    if (event.target.type === 'checkbox') {
      event.target.closest('.chip').classList.toggle('selected', event.target.checked);
      recalculate();
    }
  });
  ['target-size', 'atmosphere-visibility', 'dt0', 'bg-temp'].forEach((id) => {
    document.getElementById(id).addEventListener('input', recalculate);
  });
  document.getElementById('mrtd-h-body').addEventListener('input', recalculate);
  document.getElementById('mrtd-v-body').addEventListener('input', recalculate);
  document.getElementById('netd').addEventListener('input', function () {
    const err = validateRange(this.value, 0.0001, 10, 'K');
    if (err) showError('netd', err); else clearError('netd');
    recalculate();
  });
  document.getElementById('generate-mrtd').addEventListener('click', () => {
    const err = validateRange(document.getElementById('netd').value, 0.0001, 10, 'K');
    if (err) { showError('netd', err); return; }
    clearError('netd');
    generateMrtd();
    recalculate();
  });
  document.getElementById('chart-target').addEventListener('change', () => {
    renderChart();
    const q = new URLSearchParams(window.location.search);
    const ct = document.getElementById('chart-target').value;
    if (ct && ct !== 'all') q.set('ct', ct); else q.delete('ct');
    try { window.history.replaceState(null, '', window.location.pathname + '?' + q.toString()); } catch (e) { /* history unavailable */ }
  });
  document.getElementById('calculate-button').addEventListener('click', recalculate);
  document.getElementById('download-csv').addEventListener('click', () => {
    const csv = buildCsv();
    if (!csv) { toast('Nothing to export yet.'); return; }
    download('fov-dri-range-matrix.csv', csv, 'text/csv');
    toast('Range matrix downloaded (.csv)');
  });

  initSteppers();
  initSegmentedKeys();
  initSegmentedAria();
  updateCriteriaHint();
  renderFocalChips();
  renderTargetChips();
  generateMrtd();
  recalculate();
  initAnalysis(calcAdapter);
}

init();

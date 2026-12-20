/* ============================================================
   FOVLab calculator controller
   DOM wiring around the pure engine in ../lib/math.js
   ============================================================ */
import {
  TARGETS, FOCAL_LENGTHS, parseFractional, validateRange, validateResolution,
  fmtNumber, fmtPx, fmtKm, sortedCurve, mrtdAverage, srfAverage,
  mrtdCurvesFromNetd, compute,
} from '../lib/math.js';
import { BASE } from '../lib/url.js';

/* ---------------- Local state ---------------- */
let customFocalLengths = [];
let mrtdH = [];
let mrtdV = [];
let lastReport = '';
let lastChartData = null;
let lastComputed = null;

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

/* ---------------- Toast ---------------- */
let toastTimer = null;
function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

/* ---------------- Shared URL state ---------------- */
function readStateFromUrl() {
  const q = new URLSearchParams(window.location.search);
  if (![...q.keys()].length) return null;
  const num = (k) => { const s = q.get(k); return s === null ? undefined : parseFractional(s); };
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
  const url = window.location.pathname + '?' + q.toString();
  try { window.history.replaceState(null, '', url); } catch (e) { /* file:// or history restrictions */ }
}

/* ---------------- Generic helpers ---------------- */
function selectButton(groupId, value) {
  document.getElementById(groupId).querySelectorAll('button').forEach((b) => {
    const on = b.getAttribute('data-value') === value;
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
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
  lastReport = '';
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
    if (err) { showError('atmosphere-visibility', err); return { sigma: null, label: 'None', stanag: false }; }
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
  const prevTarget = targetSel.value;
  targetSel.innerHTML = v.targets.map((t, i) =>
    '<option value="' + i + '">' + t.label + '</option>'
  ).join('');
  if (Array.from(targetSel.options).some((o) => o.value === prevTarget)) targetSel.value = prevTarget;
}

function renderChart() {
  if (!lastChartData) return;
  const { rows, v, prob, tasks } = lastChartData;
  const targetSel = document.getElementById('chart-target');
  const target = v.targets[parseInt(targetSel.value, 10)] || v.targets[0];
  const keys = { '50': 'r50', '70': 'r70', '90': 'r90' };
  const chartTasks = tasks.filter((t) => ['Detection', 'Recognition', 'Identification'].indexOf(t.task) !== -1);
  const focals = v.focalLengths;
  const colors = ['#4f8cff', '#22d3ee', '#a78bfa', '#f5b544', '#34d399', '#f472b6', '#facc15', '#60a5fa', '#fb7185'];
  const W = 720; const left = 132; const right = 96; const top = 18; const barH = 12; const barGap = 3;
  const groupH = 20 + focals.length * (barH + barGap) + 6;
  const H = top + chartTasks.length * groupH + 26;
  const usable = W - left - right;

  let max = 0;
  focals.forEach((f) => chartTasks.forEach((t) => {
    const row = rows.find((r) => r.target === target && r.f === f && r.task === t);
    const value = row ? row[keys[prob]] : NaN;
    if (isFinite(value) && value > max) max = value;
  }));

  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="D/R/I range comparison for all selected lenses">';
  [0, max / 2, max].forEach((tick) => {
    const x = left + (max > 0 ? (tick / max) * usable : 0);
    svg += '<line x1="' + x + '" y1="' + (top - 6) + '" x2="' + x + '" y2="' + (H - 24) + '" stroke="var(--border)" stroke-dasharray="3 4"/>';
    svg += '<text x="' + x + '" y="' + (H - 8) + '" fill="var(--muted)" font-size="11" text-anchor="middle">' +
      (max > 0 ? tick.toFixed(2) + ' km' : '—') + '</text>';
  });

  chartTasks.forEach((t, ti) => {
    const gTop = top + ti * groupH;
    svg += '<text x="' + left + '" y="' + (gTop + 10) + '" fill="var(--text-soft)" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">' +
      t.task.toUpperCase() + '</text>';
    focals.forEach((f, fi) => {
      const row = rows.find((r) => r.target === target && r.f === f && r.task === t);
      const value = row ? row[keys[prob]] : NaN;
      const y = gTop + 16 + fi * (barH + barGap);
      const c = colors[fi % colors.length];
      const w = (isFinite(value) && max > 0) ? Math.max(2, (value / max) * usable) : 0;
      svg += '<rect x="' + left + '" y="' + y + '" width="' + usable + '" height="' + barH + '" rx="4" fill="var(--surface-3)" opacity="0.7"/>';
      svg += '<rect x="' + left + '" y="' + y + '" width="' + w + '" height="' + barH + '" rx="4" fill="' + c + '"/>';
      svg += '<text x="' + (left + w + 7) + '" y="' + (y + barH - 2) + '" fill="var(--text)" font-size="10" font-weight="600" font-family="JetBrains Mono, monospace">' +
        (isFinite(value) ? fmtKm(value) : '—') + '</text>';
    });
  });
  svg += '</svg>';
  document.getElementById('chart-content').innerHTML = svg;
  document.getElementById('chart-legend').innerHTML = focals.map((f, i) =>
    '<span><i style="background:' + colors[i % colors.length] + '"></i>' + fmtNumber(f) + ' mm</span>'
  ).join('');
  document.getElementById('chart-hint').textContent =
    v.mode === 'stanag' && v.mrtdMethod !== 'calculated'
      ? 'Measured MRTD is fixed for one system, so STANAG ranges do not change with focal length. Switch MRTD method to Calculated to model a separate curve per lens.'
      : v.mode === 'stanag'
        ? 'Calculated MRTD is modelled per lens from NETD and sampling MTF, so each bar reflects that lens. Annex A/B intersection math is unchanged.'
        : 'Johnson legacy ranges scale with IFOV, so each selected lens produces a different range.';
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

/* ---------------- Theme ---------------- */
function initTheme() {
  const root = document.documentElement;
  const apply = (theme) => {
    root.dataset.theme = theme;
    const dark = document.getElementById('theme-dark');
    const light = document.getElementById('theme-light');
    dark.classList.toggle('active', theme === 'dark');
    light.classList.toggle('active', theme === 'light');
    dark.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    light.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
    try { localStorage.setItem('fov-theme', theme); } catch (e) { /* ignore */ }
  };
  apply(root.dataset.theme === 'light' ? 'light' : 'dark');
  document.getElementById('theme-dark').addEventListener('click', () => apply('dark'));
  document.getElementById('theme-light').addEventListener('click', () => apply('light'));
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
  let fovHtml = '<div class="table-wrap"><table class="data"><thead><tr>' +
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
  let criteriaHtml = '<div class="table-wrap"><table class="data compact"><thead><tr>' +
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
  let rangeHtml = '<div class="table-wrap"><table class="data compact"><thead><tr>' +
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
    ' rows · each cell: 50% / 70% / 90% range (km, or m below 1 km) · highlighted value = selected probability · τ = exp(−σ·R) at the selected probability, in task order.</p>';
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

  /* ---- Method / reference ---- */
  document.getElementById('method-content').innerHTML = methodHtml();
  document.getElementById('method-content').insertAdjacentHTML('beforeend',
    '<p><a href="' + BASE + 'method/">Read the full method, assumptions and references →</a></p>');

  /* ---- Downloadable report ---- */
  lastReport = buildReportText(v, result, isStanag, prob);
  writeStateToUrl(v);
}

function buildReportText(v, result, isStanag, prob) {
  const { optics, tasks, rows, stanagReport } = result;
  const lines = [];
  lines.push('EO/IR Sensor Performance Calculator — Results');
  lines.push('Generated: ' + new Date().toLocaleString());
  lines.push('Criteria model: ' + (isStanag ? 'STANAG 4347 Ed.1 (1/3/6 lp @50%)' : 'Johnson legacy (1/4/6.4 lp @50%)'));
  lines.push('Resolution: ' + v.width + 'x' + v.height + ' px; pitch: ' + fmtNumber(v.pitch) + ' µm');
  lines.push('Focal lengths (mm): ' + v.focalLengths.map(fmtNumber).join(', '));
  lines.push('Targets: ' + v.targets.map((t) => t.label + ' (' + t.cd.toFixed(2) + ' m)').join(', '));
  lines.push('Probability focus: ' + prob + '%' + (prob !== '50' ? ' (non-STANAG extension)' : ''));
  lines.push('Task set: ' + (v.taskSet === 'dori' ? 'D/O/R/I' : 'D/R/I'));
  lines.push('Atmosphere: ' + v.atmosphere.label);
  lines.push('MRTD method: ' + v.mrtdMethod + '; ΔT0 = ' + fmtNumber(v.dt0) + ' K at ' + fmtNumber(v.bg) + ' K');
  lines.push('');
  lines.push('FOV/IFOV: ' + optics.map((o) => fmtNumber(o.f) + 'mm ' + o.hFov.toFixed(2) + 'x' + o.vFov.toFixed(2) + 'deg ' + o.ifovMrad.toFixed(3) + 'mrad ' + o.cyPerMrad.toFixed(3) + 'cy/mrad').join(' | '));
  lines.push('');
  lines.push('Criteria: ' + tasks.map((t) => t.task + ' ' + [t.lp50, t.lp70, t.lp90].map(fmtPx).join('/') + ' lp').join(' | '));
  lines.push('');
  lines.push('Target\tFocal(mm)\tTask\tR50(km)\tR70(km)\tR90(km)\ttau@focus');
  rows.forEach((r) => lines.push([r.target.label, fmtNumber(r.f), r.task.task,
    isFinite(r.r50) ? r.r50.toFixed(3) : 'inf',
    isFinite(r.r70) ? r.r70.toFixed(3) : 'inf',
    isFinite(r.r90) ? r.r90.toFixed(3) : 'inf',
    r.tau === null ? '-' : r.tau.toFixed(3)].join('\t')));
  lines.push('');
  lines.push('STANAG reference report: D ' + fmtKm(stanagReport.detection) + ', R ' + fmtKm(stanagReport.recognition) + ', I ' + fmtKm(stanagReport.identification) + '; ' + v.atmosphere.label + '; MRTD ' + v.mrtdMethod + '.');
  return lines.join('\r\n');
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
    const preset = document.querySelector('#resolution-buttons button[data-value="' + s.resolution + '"]');
    if (preset) selectButton('resolution-buttons', s.resolution);
    else {
      selectButton('resolution-buttons', 'custom');
      document.getElementById('resolution-input-group').classList.add('visible');
      document.getElementById('custom-resolution').value = s.resolution;
    }
  }
  if (s.pitch) {
    const preset = document.querySelector('#pixel-pitch-buttons button[data-value="' + s.pitch + '"]');
    if (preset) selectButton('pixel-pitch-buttons', s.pitch);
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
    const preset = document.querySelector('#atmosphere-buttons button[data-value="' + s.atmosphere + '"]');
    if (preset) selectButton('atmosphere-buttons', s.atmosphere);
    if (s.atmosphere === 'custom') {
      document.getElementById('atmosphere-custom-group').classList.add('visible');
      if (s.visibility) document.getElementById('atmosphere-visibility').value = s.visibility;
    }
  }
}

function initSegmentedAria() {
  ['resolution-buttons', 'pixel-pitch-buttons', 'criteria-mode-buttons', 'probability-buttons', 'stanag-taskset-buttons', 'atmosphere-buttons', 'mrtd-method-buttons'].forEach((groupId) => {
    const group = document.getElementById(groupId);
    group.setAttribute('role', 'group');
    group.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', b.classList.contains('selected') ? 'true' : 'false');
    });
  });
}

/* ---------------- Event wiring ---------------- */
function init() {
  const urlState = readStateFromUrl();
  applyUrlState(urlState);

  ['resolution-buttons', 'pixel-pitch-buttons', 'criteria-mode-buttons', 'probability-buttons', 'stanag-taskset-buttons', 'atmosphere-buttons', 'mrtd-method-buttons'].forEach((groupId) => {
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
  document.getElementById('chart-target').addEventListener('change', renderChart);
  document.getElementById('export-pdf').addEventListener('click', () => window.print());
  document.getElementById('calculate-button').addEventListener('click', recalculate);
  document.getElementById('download-button').addEventListener('click', () => {
    if (!lastReport) recalculate();
    if (!lastReport) { toast('Nothing to download — fix the highlighted input errors first.'); return; }
    download('fov-dri-results.txt', lastReport, 'text/plain');
    toast('Results downloaded (.txt)');
  });
  document.getElementById('download-csv').addEventListener('click', () => {
    const csv = buildCsv();
    if (!csv) { toast('Nothing to export yet.'); return; }
    download('fov-dri-range-matrix.csv', csv, 'text/csv');
    toast('Range matrix downloaded (.csv)');
  });
  document.getElementById('share-button').addEventListener('click', async () => {
    const url = window.location.href;
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch (e) {
      /* clipboard permission denied → fall back to a hidden textarea */
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch (e2) { copied = false; }
    }
    if (copied) toast('Link copied to clipboard');
    else window.prompt('Copy this link:', url);
  });

  initTheme();
  initSteppers();
  initSegmentedAria();
  updateCriteriaHint();
  renderFocalChips();
  renderTargetChips();
  generateMrtd();
  recalculate();
}

init();

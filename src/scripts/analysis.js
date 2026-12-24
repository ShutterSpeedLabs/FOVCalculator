/* Engineering analysis on every ToolLayout page. The page itself is the model:
   we set inputs, let its renderer run synchronously and read the results.
   Requirements · sensitivity (tornado) · Monte Carlo · 2-D trade space. */
import { BASE } from '../lib/url.js';
import { parseDisplayedNumber, seededRandom } from '../lib/teach.js';
import { samplePerturbed, summarize, yieldFraction, histogram, tornado, linspace, requirementStatus } from '../lib/analysis.js';
import { formatNumber as fmt } from '../lib/format.js';
import { allInputs, isSystem, metrics, metricName, metricValue, labelFor, inputDisplay, setValue, snapshot, restore, batch, analysisInputs, relevantSystemInputs, textOf } from './page-model.js';

const root = document.getElementById('analysis');
const PAGE = window.location.pathname.startsWith(BASE) ? window.location.pathname.slice(BASE.length) : window.location.pathname;
const REQ_KEY = 'fov-requirements';
const RES_KEY = 'fov-results';
const isBatch = () => Boolean(document.documentElement.dataset.batch);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const store = (() => { try { return window.localStorage; } catch { return null; } })();
const readJson = (key) => { try { return JSON.parse(store?.getItem(key) || '{}') || {}; } catch { return {}; } };
const writeJson = (key, value) => { try { store?.setItem(key, JSON.stringify(value)); } catch { /* quota */ } };

/* ---------------- Model access ---------------- */
const outputs = () => metrics().map((m, i) => ({ i, name: metricName(m), value: parseDisplayedNumber(metricValue(m)) }));
const numericOutputs = () => outputs().filter((o) => Number.isFinite(o.value));
const readOutput = (i) => parseDisplayedNumber(metricValue(metrics()[i]));
const inputLabel = (el) => { const { name, unit } = labelFor(el); return unit ? name + ' (' + unit + ')' : name; };
const clampToInput = (el, v) => {
  let x = v;
  if (el.min !== '' && Number.isFinite(Number(el.min))) x = Math.max(Number(el.min), x);
  if (el.max !== '' && Number.isFinite(Number(el.max))) x = Math.min(Number(el.max), x);
  return Number(x.toPrecision(8));
};

/** Async batch: chunks of work with the page kept responsive, inputs restored after. */
async function asyncBatch(work) {
  const snap = snapshot();
  document.documentElement.dataset.batch = '1';
  try {
    await work(() => new Promise((r) => setTimeout(r, 0)));
  } finally {
    restore(snap);
    delete document.documentElement.dataset.batch;
    refreshRequirements();
  }
}

function fillOutputSelect(sel, keep) {
  const prev = keep ?? sel.value;
  sel.innerHTML = numericOutputs().map((o) => '<option value="' + o.i + '">' + esc(o.name) + '</option>').join('');
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

/* ---------------- Requirements & margins ---------------- */
let requirements = (readJson(REQ_KEY)[PAGE] ?? []).filter((r) => r && typeof r.metric === 'string');

function saveRequirements() {
  const all = readJson(REQ_KEY);
  if (requirements.length) all[PAGE] = requirements; else delete all[PAGE];
  writeJson(REQ_KEY, all);
}

function statusFor(req) {
  const m = metrics().find((x) => metricName(x) === req.metric);
  if (!m) return { value: '—', pass: null, margin: NaN };
  const st = requirementStatus(parseDisplayedNumber(metricValue(m)), req.op, Number(req.value));
  return { value: metricValue(m), ...st };
}

const marginText = (st) => (Number.isFinite(st.margin) ? (st.margin >= 0 ? '+' : '') + fmt(st.margin * 100, 1) + ' %' : st.pass === true ? '∞' : '—');

function renderRequirementRows() {
  const body = $('an-req-body');
  const names = outputs().map((o) => o.name);
  body.innerHTML = requirements.length ? requirements.map((r, i) =>
    '<tr data-i="' + i + '"><td><select class="field-input an-r-metric" aria-label="Result">' +
    names.map((n) => '<option' + (n === r.metric ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></td>' +
    '<td><select class="field-input an-r-op" aria-label="Condition"><option value=">="' + (r.op === '>=' ? ' selected' : '') + '>≥ (at least)</option><option value="<="' + (r.op === '<=' ? ' selected' : '') + '>≤ (at most)</option></select></td>' +
    '<td><input type="number" step="any" class="field-input an-r-value" aria-label="Limit" value="' + esc(r.value ?? '') + '"></td>' +
    '<td class="an-r-current"></td><td class="an-r-margin"></td>' +
    '<td><button type="button" class="btn btn-sm btn-ghost an-r-del" aria-label="Remove requirement">×</button></td></tr>').join('')
    : '<tr><td colspan="6" class="hint">No requirements yet. Add one to track pass/fail and margin.</td></tr>';
  refreshRequirements();
}

function refreshRequirements() {
  if (!root || isBatch()) return;
  // Result cards
  for (const m of metrics()) {
    m.classList.remove('req-pass', 'req-fail');
    m.querySelector('.req-badge')?.remove();
  }
  const rows = [...$('an-req-body').querySelectorAll('tr[data-i]')];
  requirements.forEach((r, i) => {
    const st = statusFor(r);
    const row = rows[i];
    if (row) {
      row.querySelector('.an-r-current').textContent = st.value;
      const mc = row.querySelector('.an-r-margin');
      mc.textContent = st.pass === null ? 'n/a' : (st.pass ? '✓ ' : '✗ ') + marginText(st);
      mc.className = 'an-r-margin ' + (st.pass === null ? '' : st.pass ? 'ab-up' : 'ab-down');
    }
    const m = metrics().find((x) => metricName(x) === r.metric);
    if (m && st.pass !== null && r.value !== '' && r.value != null) {
      m.classList.add(st.pass ? 'req-pass' : 'req-fail');
      const badge = document.createElement('div');
      badge.className = 'req-badge';
      badge.textContent = (st.pass ? '✓ ' : '✗ ') + (r.op === '>=' ? '≥ ' : '≤ ') + r.value + ' · ' + marginText(st);
      m.append(badge);
    }
  });
  scheduleSnapshot();
}

/** Keep the latest inputs, results and requirement status for the report. */
let snapTimer = 0;
function scheduleSnapshot() {
  clearTimeout(snapTimer);
  snapTimer = setTimeout(() => {
    if (isBatch()) return;
    const all = readJson(RES_KEY);
    all[PAGE] = {
      title: textOf(document.querySelector('.page-head h1')),
      path: PAGE,
      at: new Date().toISOString(),
      system: (() => { try { return JSON.parse(store?.getItem('fov-system') || 'null'); } catch { return null; } })(),
      inputs: (() => { const rel = new Set(relevantSystemInputs()); return allInputs().filter((el) => !isSystem(el) || rel.has(el)); })().map((el) => ({ name: labelFor(el).name, value: inputDisplay(el), unit: el.tagName === 'SELECT' ? '' : labelFor(el).unit })),
      results: outputs().map((o, i) => ({ name: o.name, value: metricValue(metrics()[i]) })),
      requirements: requirements.map((r) => { const st = statusFor(r); return { metric: r.metric, op: r.op, value: r.value, current: st.value, pass: st.pass, margin: st.margin }; }),
    };
    writeJson(RES_KEY, all);
  }, 400);
}

/* ---------------- Sensitivity ---------------- */
function tornadoSvg(rows, base, outName) {
  const W = 620, L = 190, R = 90, rowH = 24, T = 26;
  const H = T + rows.length * rowH + 30;
  const maxD = Math.max(1e-30, ...rows.map((r) => Math.max(Math.abs(r.dLow), Math.abs(r.dHigh))));
  const mid = L + (W - L - R) / 2;
  const half = (W - L - R) / 2;
  const X = (d) => mid + (d / maxD) * half;
  let g = '<line x1="' + mid + '" y1="' + (T - 8) + '" x2="' + mid + '" y2="' + (H - 24) + '" stroke="var(--border-strong)"/>' +
    '<text x="' + mid + '" y="' + (T - 12) + '" fill="var(--muted)" font-size="10" text-anchor="middle" font-family="JetBrains Mono, monospace">' + esc(outName) + ' = ' + fmt(base, 3) + '</text>';
  rows.forEach((r, i) => {
    const y = T + i * rowH;
    const bar = (d, color, label) => {
      const x0 = Math.min(mid, X(d)), w = Math.abs(X(d) - mid);
      return '<rect x="' + x0.toFixed(1) + '" y="' + y + '" width="' + Math.max(1, w).toFixed(1) + '" height="16" rx="3" fill="' + color + '"><title>' + esc(label) + '</title></rect>';
    };
    g += '<text x="' + (L - 8) + '" y="' + (y + 12) + '" fill="var(--text-soft)" font-size="10.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + esc(r.name.length > 26 ? r.name.slice(0, 25) + '…' : r.name) + '</text>';
    g += bar(r.dLow, 'var(--accent-2)', r.name + ' −: ' + fmt(r.low, 4));
    g += bar(r.dHigh, 'var(--accent)', r.name + ' +: ' + fmt(r.high, 4));
    g += '<text x="' + (W - R + 8) + '" y="' + (y + 12) + '" fill="var(--muted)" font-size="10" font-family="JetBrains Mono, monospace">±' + fmt(r.swing / 2, 3) + '</text>';
  });
  g += '<text x="' + L + '" y="' + (H - 6) + '" fill="var(--accent-2)" font-size="10" font-family="JetBrains Mono, monospace">■ input −step</text><text x="' + (L + 120) + '" y="' + (H - 6) + '" fill="var(--accent)" font-size="10" font-family="JetBrains Mono, monospace">■ input +step</text>';
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tornado chart of input sensitivities for ' + esc(outName) + '">' + g + '</svg>';
}

function runSensitivity() {
  const out = Number($('an-sens-out').value);
  const stepPct = Number($('an-sens-step').value);
  const outName = outputs()[out]?.name ?? '';
  const inputs = analysisInputs();
  const base = readOutput(out);
  const rows = batch(() => inputs.flatMap((el) => {
    const nominal = Number(el.value);
    if (!Number.isFinite(nominal) || nominal === 0) return [];
    const at = (k) => {
      setValue(el, clampToInput(el, nominal * k));
      const y = readOutput(out);
      setValue(el, nominal);
      return y;
    };
    return [{ name: inputLabel(el), nominal: inputDisplay(el), low: at(1 - stepPct / 100), high: at(1 + stepPct / 100), stepPct }];
  }));
  refreshRequirements();
  const sorted = tornado(base, rows);
  $('an-sens-plot').innerHTML = sorted.length ? tornadoSvg(sorted, base, outName) : '<p class="hint">No numeric inputs affect this result.</p>';
  $('an-sens-body').innerHTML = sorted.map((r) => '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.nominal) + '</td><td>' + fmt(r.low, 4) + '</td><td>' + fmt(r.high, 4) + '</td><td>' + fmt(r.elasticity, 2) + '</td></tr>').join('');
}

/* ---------------- Monte Carlo ---------------- */
function renderTolerances() {
  const grid = $('an-mc-tols');
  const keep = Object.fromEntries([...grid.querySelectorAll('input')].map((i) => [i.dataset.id, i.value]));
  grid.innerHTML = analysisInputs().map((el) =>
    '<label><span>' + esc(inputLabel(el)) + '</span><input type="number" class="field-input" min="0" step="any" data-id="' + esc(el.id) + '" placeholder="default" value="' + esc(keep[el.id] ?? '') + '"><span class="badge">±%</span></label>').join('');
}

function prefillLimit() {
  const name = outputs()[Number($('an-mc-out').value)]?.name;
  const req = requirements.find((r) => r.metric === name && r.value !== '');
  if (req) { $('an-mc-op').value = req.op; $('an-mc-limit').value = req.value; }
}

function histogramSvg(values, outName, op, limit, stats) {
  const { edges, counts } = histogram(values, 28);
  if (!counts.length) return '<p class="hint">No finite results.</p>';
  const W = 620, H = 240, L = 46, R = 14, T = 12, B = 40;
  const lo = edges[0], hi = edges[edges.length - 1];
  const maxC = Math.max(...counts);
  const X = (x) => L + ((x - lo) / (hi - lo)) * (W - L - R);
  const Y = (c) => T + (1 - c / maxC) * (H - T - B);
  let g = '';
  counts.forEach((c, i) => {
    const x0 = X(edges[i]), x1 = X(edges[i + 1]);
    const centre = (edges[i] + edges[i + 1]) / 2;
    const fail = op && Number.isFinite(limit) && (op === '>=' ? centre < limit : centre > limit);
    g += '<rect x="' + (x0 + 0.5).toFixed(1) + '" y="' + Y(c).toFixed(1) + '" width="' + Math.max(0.5, x1 - x0 - 1).toFixed(1) + '" height="' + (H - B - Y(c)).toFixed(1) + '" fill="' + (fail ? 'var(--danger)' : 'var(--accent)') + '" opacity="0.85"><title>' + fmt(edges[i], 4) + ' – ' + fmt(edges[i + 1], 4) + ': ' + c + '</title></rect>';
  });
  const vline = (x, color, label) => (x >= lo && x <= hi ? '<line x1="' + X(x) + '" y1="' + T + '" x2="' + X(x) + '" y2="' + (H - B) + '" stroke="' + color + '" stroke-width="1.5" stroke-dasharray="4 3"/><text x="' + (X(x) + 4) + '" y="' + (T + 10) + '" fill="' + color + '" font-size="9.5" font-family="JetBrains Mono, monospace">' + label + '</text>' : '');
  g += vline(stats.p5, 'var(--muted)', 'P5') + vline(stats.p95, 'var(--muted)', 'P95') + vline(stats.mean, 'var(--text)', 'mean');
  if (op && Number.isFinite(limit)) g += vline(limit, 'var(--danger)', 'limit');
  [0, 0.5, 1].forEach((t) => {
    const x = lo + (hi - lo) * t;
    g += '<text x="' + X(x) + '" y="' + (H - B + 15) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + fmt(x, 3) + '</text>';
  });
  g += '<text x="' + (W / 2) + '" y="' + (H - 4) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + esc(outName) + ' · ' + values.length + ' samples</text>';
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Monte Carlo histogram of ' + esc(outName) + '">' + g + '</svg>';
}

async function runMonteCarlo() {
  const runBtn = $('an-mc-run');
  const out = Number($('an-mc-out').value);
  const outName = outputs()[out]?.name ?? '';
  const n = Number($('an-mc-n').value);
  const dist = $('an-mc-dist').value;
  const defTol = Number($('an-mc-tol').value);
  const tolById = Object.fromEntries([...$('an-mc-tols').querySelectorAll('input')].map((i) => [i.dataset.id, i.value === '' ? defTol : Number(i.value)]));
  const inputs = analysisInputs().map((el) => ({ el, nominal: Number(el.value), tol: tolById[el.id] ?? defTol })).filter((x) => Number.isFinite(x.nominal));
  const op = $('an-mc-op').value;
  const limit = Number($('an-mc-limit').value);
  const rng = seededRandom(Math.floor(Math.random() * 2 ** 31));
  const values = [];
  runBtn.disabled = true;
  try {
    await asyncBatch(async (yieldToUi) => {
      for (let k = 0; k < n; k++) {
        for (const x of inputs) setValue(x.el, clampToInput(x.el, samplePerturbed(x.nominal, x.tol, rng, dist)));
        values.push(readOutput(out));
        if (k % 50 === 49) { $('an-mc-progress').textContent = 'Running… ' + (k + 1) + ' / ' + n; await yieldToUi(); }
      }
    });
  } finally {
    runBtn.disabled = false;
  }
  const s = summarize(values);
  const y = op && $('an-mc-limit').value !== '' ? yieldFraction(values, op, limit) : NaN;
  $('an-mc-progress').textContent = 'Done: ' + s.n + ' samples' + (s.n < values.length ? ' (' + (values.length - s.n) + ' not finite)' : '') + '.';
  $('an-mc-plot').innerHTML = histogramSvg(values, outName, op, limit, s);
  const card = (k, v, sub) => '<div class="metric"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + sub + '</div></div>';
  $('an-mc-stats').innerHTML = card('Mean', fmt(s.mean, 4), 'σ ' + fmt(s.std, 4) + ' (' + fmt((s.std / Math.abs(s.mean)) * 100, 1) + ' %)') +
    card('P5 … P95', fmt(s.p5, 4) + ' … ' + fmt(s.p95, 4), '90 % of builds') +
    card('Min … max', fmt(s.min, 4) + ' … ' + fmt(s.max, 4), 'over the sample') +
    card('Yield', Number.isFinite(y) ? fmt(y * 100, 1) + ' %' : '—', Number.isFinite(y) ? 'result ' + (op === '>=' ? '≥ ' : '≤ ') + limit : 'set a limit');
}

/* ---------------- Trade space ---------------- */
/** Tool inputs first (the usual trade axes), then the System fields this tool uses. */
const tradeInputs = () => {
  const list = analysisInputs();
  return [...list.filter((el) => !el.id.startsWith('sys-')), ...list.filter((el) => el.id.startsWith('sys-'))];
};
function fillTradeSelects() {
  const list = tradeInputs();
  for (const [sel, idx] of [[$('an-tx'), 0], [$('an-ty'), 1]]) {
    const prev = sel.value;
    sel.innerHTML = list.map((el) => '<option value="' + esc(el.id) + '">' + esc(inputLabel(el)) + '</option>').join('');
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    else if (list[idx]) sel.value = list[idx].id;
  }
  defaultRange('x');
  defaultRange('y');
}
function defaultRange(axis) {
  const el = document.getElementById($(axis === 'x' ? 'an-tx' : 'an-ty').value);
  if (!el) return;
  const v = Number(el.value) || 1;
  $(axis === 'x' ? 'an-tx0' : 'an-ty0').value = String(clampToInput(el, Number((v * 0.5).toPrecision(3))));
  $(axis === 'x' ? 'an-tx1' : 'an-ty1').value = String(clampToInput(el, Number((v * 2).toPrecision(3))));
}

const VIRIDIS = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];
function colourAt(t) {
  const x = Math.min(1, Math.max(0, t)) * (VIRIDIS.length - 1);
  const i = Math.min(VIRIDIS.length - 2, Math.floor(x));
  const f = x - i;
  const c = VIRIDIS[i].map((a, k) => Math.round(a + (VIRIDIS[i + 1][k] - a) * f));
  return 'rgb(' + c.join(',') + ')';
}

async function runTrade() {
  const xs = document.getElementById($('an-tx').value);
  const ys = document.getElementById($('an-ty').value);
  if (!xs || !ys || xs === ys) { $('an-trade-progress').textContent = 'Pick two different inputs.'; return; }
  const n = Number($('an-tn').value);
  const out = Number($('an-tout').value);
  const outName = outputs()[out]?.name ?? '';
  const x0 = Number($('an-tx0').value), x1 = Number($('an-tx1').value);
  const y0 = Number($('an-ty0').value), y1 = Number($('an-ty1').value);
  const logX = x0 > 0 && x1 / x0 >= 10, logY = y0 > 0 && y1 / y0 >= 10;
  const xv = linspace(x0, x1, n, logX).map((v) => clampToInput(xs, v));
  const yv = linspace(y0, y1, n, logY).map((v) => clampToInput(ys, v));
  const req = requirements.find((r) => r.metric === outName && r.value !== '');
  const grid = [];
  $('an-trade-run').disabled = true;
  try {
    await asyncBatch(async (yieldToUi) => {
      for (let j = 0; j < n; j++) {
        const row = [];
        setValue(ys, yv[j]);
        for (let i = 0; i < n; i++) { setValue(xs, xv[i]); row.push(readOutput(out)); }
        grid.push(row);
        $('an-trade-progress').textContent = 'Running… ' + Math.round(((j + 1) / n) * 100) + ' %';
        await yieldToUi();
      }
    });
  } finally {
    $('an-trade-run').disabled = false;
  }
  const finite = grid.flat().filter(Number.isFinite);
  const lo = Math.min(...finite), hi = Math.max(...finite);
  const W = 620, H = 360, L = 70, R = 70, T = 12, B = 46;
  const cw = (W - L - R) / n, ch = (H - T - B) / n;
  let g = '<defs><pattern id="an-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(0,0,0,.55)" stroke-width="2"/></pattern></defs>';
  let passCount = 0;
  grid.forEach((row, j) => row.forEach((v, i) => {
    const x = L + i * cw, y = T + (n - 1 - j) * ch;
    const st = req ? requirementStatus(v, req.op, Number(req.value)) : null;
    if (st?.pass) passCount++;
    const fill = Number.isFinite(v) ? colourAt(hi > lo ? (v - lo) / (hi - lo) : 0.5) : 'var(--surface-3)';
    g += '<g class="an-cell" data-x="' + xv[i] + '" data-y="' + yv[j] + '"><rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (cw + 0.5).toFixed(1) + '" height="' + (ch + 0.5).toFixed(1) + '" fill="' + fill + '"/>' +
      (st && st.pass === false ? '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (cw + 0.5).toFixed(1) + '" height="' + (ch + 0.5).toFixed(1) + '" fill="url(#an-hatch)"/>' : '') +
      '<title>' + esc(inputLabel(xs)) + ' = ' + fmt(xv[i], 4) + '\n' + esc(inputLabel(ys)) + ' = ' + fmt(yv[j], 4) + '\n' + esc(outName) + ' = ' + fmt(v, 4) + (st ? (st.pass ? '  ✓' : '  ✗') : '') + '</title></g>';
  }));
  const tick = (t, axis) => {
    const vals = axis === 'x' ? xv : yv;
    const k = Math.round(t * (n - 1));
    return fmt(vals[k], 3);
  };
  [0, 0.5, 1].forEach((t) => {
    g += '<text x="' + (L + t * (W - L - R - cw) + cw / 2) + '" y="' + (H - B + 15) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + tick(t, 'x') + '</text>';
    g += '<text x="' + (L - 6) + '" y="' + (T + (1 - t) * (H - T - B - ch) + ch / 2 + 3) + '" fill="var(--muted)" font-size="9.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + tick(t, 'y') + '</text>';
  });
  g += '<text x="' + (L + (W - L - R) / 2) + '" y="' + (H - 8) + '" fill="var(--muted)" font-size="10" text-anchor="middle" font-family="JetBrains Mono, monospace">' + esc(inputLabel(xs)) + (logX ? ' (log)' : '') + '</text>';
  g += '<text transform="translate(14 ' + (T + (H - T - B) / 2) + ') rotate(-90)" fill="var(--muted)" font-size="10" text-anchor="middle" font-family="JetBrains Mono, monospace">' + esc(inputLabel(ys)) + (logY ? ' (log)' : '') + '</text>';
  // colour bar
  for (let k = 0; k < 20; k++) g += '<rect x="' + (W - R + 18) + '" y="' + (T + (19 - k) * ((H - T - B) / 20)).toFixed(1) + '" width="12" height="' + ((H - T - B) / 20 + 0.5).toFixed(1) + '" fill="' + colourAt(k / 19) + '"/>';
  g += '<text x="' + (W - R + 34) + '" y="' + (T + 8) + '" fill="var(--muted)" font-size="9" font-family="JetBrains Mono, monospace">' + fmt(hi, 3) + '</text><text x="' + (W - R + 34) + '" y="' + (H - B) + '" fill="var(--muted)" font-size="9" font-family="JetBrains Mono, monospace">' + fmt(lo, 3) + '</text>';
  $('an-trade-plot').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Trade space of ' + esc(outName) + '">' + g + '</svg>';
  $('an-trade-progress').textContent = req ? passCount + ' of ' + n * n + ' designs meet "' + outName + ' ' + (req.op === '>=' ? '≥' : '≤') + ' ' + req.value + '".' : 'Add a requirement on this result to shade failing designs.';
  $('an-trade-plot').querySelectorAll('.an-cell').forEach((cell) => cell.addEventListener('click', () => {
    setValue(xs, cell.dataset.x);
    setValue(ys, cell.dataset.y);
  }));
}

/* ---------------- Wiring ---------------- */
function selectTab(tab) {
  root.querySelectorAll('[role=tab]').forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  refreshSelects();
  if (tab.id === 'an-tab-mc') { renderTolerances(); prefillLimit(); }
  if (tab.id === 'an-tab-trade' && !$('an-tx').options.length) fillTradeSelects();
}

function refreshSelects() {
  fillOutputSelect($('an-sens-out'));
  fillOutputSelect($('an-mc-out'));
  fillOutputSelect($('an-tout'));
}

if (root && !new URLSearchParams(window.location.search).has('teach')) {
  const tabs = [...root.querySelectorAll('[role=tab]')];
  tabs.forEach((t) => t.addEventListener('click', () => selectTab(t)));
  root.querySelector('[role=tablist]').addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0 || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    next.focus();
    selectTab(next);
  });
  $('an-req-add').addEventListener('click', () => {
    const first = numericOutputs()[0];
    requirements.push({ metric: first?.name ?? outputs()[0]?.name ?? '', op: '>=', value: first ? String(Number(first.value.toPrecision(3))) : '' });
    saveRequirements();
    renderRequirementRows();
  });
  $('an-req-body').addEventListener('change', (e) => {
    const row = e.target.closest('tr[data-i]');
    if (!row) return;
    const r = requirements[Number(row.dataset.i)];
    if (e.target.classList.contains('an-r-metric')) r.metric = e.target.value;
    if (e.target.classList.contains('an-r-op')) r.op = e.target.value;
    saveRequirements();
    refreshRequirements();
  });
  $('an-req-body').addEventListener('input', (e) => {
    if (!e.target.classList.contains('an-r-value')) return;
    requirements[Number(e.target.closest('tr').dataset.i)].value = e.target.value;
    saveRequirements();
    refreshRequirements();
  });
  $('an-req-body').addEventListener('click', (e) => {
    if (!e.target.classList.contains('an-r-del')) return;
    requirements.splice(Number(e.target.closest('tr').dataset.i), 1);
    saveRequirements();
    renderRequirementRows();
  });
  $('an-sens-run').addEventListener('click', runSensitivity);
  $('an-mc-run').addEventListener('click', runMonteCarlo);
  $('an-mc-out').addEventListener('change', prefillLimit);
  $('an-trade-run').addEventListener('click', runTrade);
  $('an-tx').addEventListener('change', () => defaultRange('x'));
  $('an-ty').addEventListener('change', () => defaultRange('y'));
  const consoleEl = document.querySelector('.console');
  const onInput = () => setTimeout(refreshRequirements, 0);
  consoleEl?.addEventListener('input', onInput);
  consoleEl?.addEventListener('change', onInput);
  // The page's renderer may run after this module; fill again once everything has loaded.
  const init = () => { refreshSelects(); renderRequirementRows(); prefillLimit(); scheduleSnapshot(); };
  setTimeout(init, 0);
  if (document.readyState === 'complete') setTimeout(init, 50); else window.addEventListener('load', init, { once: true });
} else if (root) {
  root.hidden = true;
}

/* ============================================================
   EO/IR Sensor Performance Calculator — calculation engine
   Mathematics and STANAG 4347 criteria are unchanged.
   ============================================================ */

/* ---------------- Constants ---------------- */
const TARGETS = {
    HumanHeight:  { label: 'Human (1.8 m)',              dim: '1.8 m',       cd: 1.8, icon: '🧍' },
    HumanWidth:   { label: 'Human (0.5 m)',              dim: '0.5 m',       cd: 0.5, icon: '🧍' },
    SmallVehicle: { label: 'Small vehicle/boat (2.3 m)',  dim: '2.3 m',       cd: 2.3, icon: '🚙' },
    Stanag:       { label: 'STANAG reference (2.3 m)',    dim: '2.3 × 2.3 m', cd: 2.3, icon: '🎯' },
    Custom:       { label: 'Custom',                      dim: '',            cd: null, icon: '📐' }
};

const FOCAL_LENGTHS = [6, 9, 13, 25, 35, 50, 70, 75, 100];
const customFocalLengths = [];
let lastReport = '';
let lastChartData = null;

/* Johnson legacy criteria (line pairs per target) */
const TASKS_LEGACY = {
    dri: [
        { task: 'Detection',      desc: 'Object present',                 lp50: 1.0, lp70: 1.25, lp90: 1.56 },
        { task: 'Recognition',    desc: 'Object class',                   lp50: 4.0, lp70: 5.0,  lp90: 6.24 },
        { task: 'Identification', desc: 'Class member',                   lp50: 6.4, lp70: 8.0,  lp90: 10.0 }
    ],
    dori: [
        { task: 'Detection',      desc: 'Object present',                 lp50: 1.0, lp70: 1.25, lp90: 1.56 },
        { task: 'Orientation',    desc: 'Symmetry / aspect',              lp50: 1.4, lp70: 1.75, lp90: 2.18 },
        { task: 'Recognition',    desc: 'Object class',                   lp50: 4.0, lp70: 5.0,  lp90: 6.24 },
        { task: 'Identification', desc: 'Class member',                   lp50: 6.4, lp70: 8.0,  lp90: 10.0 }
    ]
};

/* STANAG 4347 Ed.1 para 6: 1/3/6 line pairs at 50%. 70/90 are TTPF extensions. */
const SCALE = { '50': 1, '70': 1.25, '90': 1.56 };
const TASKS_STANAG = {
    dri: [
        { task: 'Detection',      desc: 'Something is there',             lp50: 1, lp70: 1.25, lp90: 1.56 },
        { task: 'Recognition',    desc: 'Class can be discerned',         lp50: 3, lp70: 3.75, lp90: 4.68 },
        { task: 'Identification', desc: 'Specific class member',          lp50: 6, lp70: 7.50, lp90: 9.36 }
    ],
    dori: [
        { task: 'Detection',      desc: 'Something is there',             lp50: 1, lp70: 1.25, lp90: 1.56 },
        { task: 'Orientation',    desc: 'Non-STANAG extension',           lp50: 1.4, lp70: 1.75, lp90: 2.18 },
        { task: 'Recognition',    desc: 'Class can be discerned',         lp50: 3, lp70: 3.75, lp90: 4.68 },
        { task: 'Identification', desc: 'Specific class member',          lp50: 6, lp70: 7.50, lp90: 9.36 }
    ]
};

/* MRTD data: editable ν (mrad^-1) / ΔT (K) pairs */
let mrtdH = [];
let mrtdV = [];

/* ---------------- Fractional parser ---------------- */
const VULGAR = {
    '½': ' 1/2', '¼': ' 1/4', '¾': ' 3/4', '⅐': ' 1/7', '⅑': ' 1/9',
    '⅒': ' 1/10', '⅓': ' 1/3', '⅔': ' 2/3', '⅕': ' 1/5', '⅖': ' 2/5',
    '⅗': ' 3/5', '⅘': ' 4/5', '⅙': ' 1/6', '⅚': ' 5/6', '⅛': ' 1/8',
    '⅜': ' 3/8', '⅝': ' 5/8', '⅞': ' 7/8'
};

function parseFractional(input) {
    if (input === null || input === undefined) return NaN;
    let s = String(input).trim().toLowerCase();
    if (!s) return NaN;
    s = s.replace(/[µu]?m\b|mm\b|km\b|m\b|%|px/g, '').trim();
    s = s.replace(/[½¼¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, c => VULGAR[c]);
    s = s.replace(/\s+/g, ' ').trim();
    let m = s.match(/^([+-]?\d+(?:\.\d+)?)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/);
    if (m) {
        const whole = parseFloat(m[1]), num = parseFloat(m[2]), den = parseFloat(m[3]);
        if (den === 0) return NaN;
        const sign = whole < 0 ? -1 : 1;
        return sign * (Math.abs(whole) + num / den);
    }
    m = s.match(/^([+-]?\d*)\s*\/\s*(\d+)$/);
    if (m) {
        const num = (m[1] === '' || m[1] === '+' || m[1] === '-') ? 0 : parseFloat(m[1]);
        const den = parseFloat(m[2]);
        if (den === 0) return NaN;
        return num / den;
    }
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return Number(s);
    return NaN;
}

function validateRange(value, min, max, unit) {
    const n = parseFractional(value);
    if (!isFinite(n)) return 'Enter a valid number or fraction (e.g. 3 1/2, 3/4)';
    if (n < min) return 'Must be at least ' + min + ' ' + unit;
    if (n > max) return 'Must be less than ' + max + ' ' + unit;
    return null;
}

function validateResolution(value) {
    const parts = String(value).replace(/\s+/g, '').split(/[x×]/);
    if (parts.length !== 2) return 'Use WidthxHeight (e.g. 1920x1080)';
    const w = parseFractional(parts[0]), h = parseFractional(parts[1]);
    if (!isFinite(w) || !isFinite(h) || !Number.isInteger(w) || !Number.isInteger(h)) return 'Width and height must be whole numbers';
    if (w <= 0 || h <= 0) return 'Width and height must be positive';
    if (w > 10000 || h > 10000) return 'Resolution values should be less than 10000';
    return null;
}

/* ---------------- Formatting / UI helpers ---------------- */
const fmtNumber = n => Number.isInteger(n) ? String(n) : (Math.round(n * 1000) / 1000).toString();
const fmtPx = n => Number.isInteger(n) ? String(n) : n.toFixed(2);
function fmtKm(km) {
    if (!isFinite(km)) return '—';
    return km >= 1 ? km.toFixed(2) + ' km' : (km * 1000).toFixed(0) + ' m';
}
function selectButton(groupId, value) {
    document.getElementById(groupId).querySelectorAll('button').forEach(b => {
        b.classList.toggle('selected', b.getAttribute('data-value') === value);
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
    ['criteria-content', 'ranges-content', 'report-content', 'method-content', 'chart-content'].forEach(id => {
        document.getElementById(id).innerHTML = '';
    });
    ['metric-mode', 'metric-atmosphere', 'metric-probability', 'metric-combinations'].forEach(id => {
        document.getElementById(id).textContent = '—';
    });
    ['metric-mode-sub', 'metric-atmosphere-sub', 'metric-probability-sub', 'metric-combinations-sub'].forEach(id => {
        document.getElementById(id).textContent = '';
    });
    lastChartData = null;
    lastReport = '';
    document.getElementById('chart-hint').textContent = '';
    document.getElementById('chart-legend').innerHTML = '';
}

/* ---------------- Interpolation / MRTD engine ---------------- */
function sortedCurve(curve) {
    return curve.filter(p => isFinite(p.nu) && isFinite(p.dt) && p.nu > 0 && p.dt > 0)
        .sort((a, b) => a.nu - b.nu);
}
function logInterp(xs, ys, x) {
    if (xs.length === 1) return ys[0];
    const lx = Math.log(x);
    if (lx <= Math.log(xs[0])) {
        const t = (lx - Math.log(xs[0])) / (Math.log(xs[1]) - Math.log(xs[0]));
        return Math.exp(Math.log(ys[0]) + t * (Math.log(ys[1]) - Math.log(ys[0])));
    }
    if (lx >= Math.log(xs[xs.length - 1])) {
        const n = xs.length;
        const t = (lx - Math.log(xs[n - 2])) / (Math.log(xs[n - 1]) - Math.log(xs[n - 2]));
        return Math.exp(Math.log(ys[n - 2]) + t * (Math.log(ys[n - 1]) - Math.log(ys[n - 2])));
    }
    for (let i = 0; i < xs.length - 1; i++) {
        if (x <= xs[i + 1]) {
            const t = (lx - Math.log(xs[i])) / (Math.log(xs[i + 1]) - Math.log(xs[i]));
            return Math.exp(Math.log(ys[i]) + t * (Math.log(ys[i + 1]) - Math.log(ys[i])));
        }
    }
    return ys[ys.length - 1];
}
/* Invert MRTD(ν) → SRF(ΔT) = ν at that ΔT (Annex B) */
function srf(curve, dT) {
    const c = sortedCurve(curve);
    if (c.length < 2) return NaN;
    const nus = c.map(p => p.nu), dts = c.map(p => p.dt);
    return logInterp(dts, nus, dT);
}
function srfAverage(dT, hCurve, vCurve) {
    const h = srf(hCurve || mrtdH, dT), v = srf(vCurve || mrtdV, dT);
    return (isFinite(h) && isFinite(v)) ? Math.sqrt(h * v) : NaN;
}
/* MRTDav(ν): invert the geometric-mean SRF (Annex B step 6) */
function mrtdAverage(nu, hCurve, vCurve) {
    const c = sortedCurve((hCurve || mrtdH).concat(vCurve || mrtdV));
    if (c.length < 2) return NaN;
    const dts = c.map(p => p.dt);
    let lo = Math.min.apply(null, dts) / 100;
    let hi = Math.max.apply(null, dts) * 100;
    for (let i = 0; i < 80; i++) {
        const mid = Math.sqrt(lo * hi);
        if (srfAverage(mid, hCurve, vCurve) < nu) lo = mid; else hi = mid;
    }
    return Math.sqrt(lo * hi);
}

/* Solve STANAG intersection: ΔT(R)=ΔT₀·e^(−σR) with MRTDav(n·R/H) */
function stanagRange(H, n, sigma, dt0, hCurve, vCurve) {
    const f = R => dt0 * Math.exp(-sigma * R) - mrtdAverage(n * R / H, hCurve, vCurve);
    let lo = 0, hi = 0.01;
    let found = false;
    for (let i = 0; i < 60; i++) {
        hi *= 1.35;
        if (!isFinite(f(hi)) || f(hi) < 0) { found = true; break; }
        if (hi > 500) break;
    }
    if (!found) return Infinity;
    if (f(lo) <= 0) return 0;
    for (let i = 0; i < 120; i++) {
        const mid = (lo + hi) / 2;
        if (f(mid) > 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
}

/* ---------------- MRTD table UI ---------------- */
function renderMrtdTables() {
    ['h', 'v'].forEach(axis => {
        const body = document.getElementById('mrtd-' + axis + '-body');
        const data = axis === 'h' ? mrtdH : mrtdV;
        body.innerHTML = data.map((p, i) =>
            '<tr><td><input type="text" id="mrtd-' + axis + '-nu-' + i + '" value="' + p.nu.toFixed(3) + '" aria-label="MRTD ' + axis + ' frequency ' + i + '"></td>' +
            '<td><input type="text" id="mrtd-' + axis + '-dt-' + i + '" value="' + p.dt.toFixed(4) + '" aria-label="MRTD ' + axis + ' delta T ' + i + '"></td></tr>'
        ).join('');
    });
}
function readMrtdTables() {
    ['h', 'v'].forEach(axis => {
        const data = axis === 'h' ? mrtdH : mrtdV;
        data.forEach((p, i) => {
            p.nu = parseFractional(document.getElementById('mrtd-' + axis + '-nu-' + i).value);
            p.dt = parseFractional(document.getElementById('mrtd-' + axis + '-dt-' + i).value);
        });
    });
}
function generateMrtd() {
    const netd = parseFractional(document.getElementById('netd').value);
    if (!isFinite(netd) || netd <= 0) return;
    const pitch = getPitch().value || 12;
    const focal = getFocalLengths()[0] || 35;
    const ifovMrad = (pitch / 1000) / focal * 1000;
    const nuC = 1 / (2 * ifovMrad); // cycles per mrad at Nyquist
    const factors = [0.1, 0.25, 0.5, 1, 2, 4];
    mrtdH = factors.map(f => {
        const nu = f * nuC;
        return { nu: nu, dt: netd * (1 + Math.pow(nu / nuC, 2)) };
    });
    mrtdV = factors.map(f => {
        const nu = f * nuC;
        return { nu: nu, dt: netd * (1 + Math.pow(nu / (nuC * 0.9), 2)) };
    });
    renderMrtdTables();
}

/* Calculated mode: build a separate MRTD curve for each lens from NETD and
   the sampling-limited MTF (Nyquist frequency from pitch / focal length). */
function calculatedMrtdCurves(netd, pitch, focal) {
    const ifovMrad = (pitch / 1000) / focal * 1000;
    const nuC = 1 / (2 * ifovMrad);
    const factors = [0.1, 0.25, 0.5, 1, 2, 4];
    return {
        h: factors.map(f => {
            const nu = f * nuC;
            return { nu: nu, dt: netd * (1 + Math.pow(nu / nuC, 2)) };
        }),
        v: factors.map(f => {
            const nu = f * nuC;
            return { nu: nu, dt: netd * (1 + Math.pow(nu / (nuC * 0.9), 2)) };
        })
    };
}

function curvesForFocal(v, focal) {
    if (v.mode === 'stanag' && v.mrtdMethod === 'calculated') {
        return calculatedMrtdCurves(v.netd, v.pitch, focal);
    }
    return { h: mrtdH, v: mrtdV };
}

/* ---------------- Chip rendering ---------------- */
function renderFocalChips() {
    const container = document.getElementById('focal-length-buttons');
    const previous = Array.from(container.querySelectorAll('input:checked')).map(el => parseFloat(el.value));
    const selectedValues = previous.length ? previous : [35];
    const values = FOCAL_LENGTHS.concat(customFocalLengths)
        .filter((v, i, a) => a.indexOf(v) === i)
        .sort((a, b) => a - b);
    container.innerHTML = values.map(v => {
        const checked = selectedValues.indexOf(v) !== -1;
        return '<label class="chip' + (checked ? ' selected' : '') + '" data-value="' + v + '">' +
            '<input type="checkbox" value="' + v + '"' + (checked ? ' checked' : '') + '>' +
            '<span>' + fmtNumber(v) + ' mm</span>' +
            (customFocalLengths.indexOf(v) !== -1 ? '<button type="button" class="remove" title="Remove">×</button>' : '') +
            '</label>';
    }).join('');
}
function renderTargetChips() {
    const container = document.getElementById('target-buttons');
    container.innerHTML = Object.keys(TARGETS).map(key => {
        const t = TARGETS[key];
        const checked = key === 'HumanHeight';
        return '<label class="chip' + (checked ? ' selected' : '') + '" data-value="' + key + '">' +
            '<input type="checkbox" value="' + key + '"' + (checked ? ' checked' : '') + '>' +
            '<span class="ico">' + t.icon + '</span><span>' + t.label + '</span></label>';
    }).join('');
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
        .map(el => parseFloat(el.value)).filter(isFinite).sort((a, b) => a - b);
}
function getTargets() {
    const keys = Array.from(document.querySelectorAll('#target-buttons input:checked')).map(el => el.value);
    const errorDiv = document.getElementById('target-custom-error');
    errorDiv.classList.remove('visible');
    const targets = [];
    keys.forEach(key => {
        const t = TARGETS[key];
        if (key === 'Custom') {
            const size = parseFractional(document.getElementById('target-size').value);
            if (!isFinite(size) || size <= 0) {
                errorDiv.textContent = 'Enter a valid critical dimension (decimals or fractions accepted).';
                errorDiv.classList.add('visible');
                return;
            }
            targets.push({ key: 'Custom', label: 'Custom', dim: fmtNumber(size) + ' m', cd: size, icon: '📐' });
        } else if (t) {
            targets.push(Object.assign({ key: key }, t));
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
        const h = sortedCurve(mrtdH), v = sortedCurve(mrtdV);
        if (h.length < 2 || v.length < 2) return { error: 'Enter at least two valid MRTD points for both horizontal and vertical.' };
        const increasing = c => c.every((p, i) => i === 0 || p.dt >= c[i - 1].dt);
        if (!increasing(h) || !increasing(v)) {
            return { error: 'MRTD ΔT values must not decrease as spatial frequency increases. Check the MRTD tables.' };
        }
    }
    return {
        resolution: resolution.value,
        pitch: pitch.value,
        focalLengths: focalLengths,
        targets: targets,
        mode: mode,
        probability: getSelectedValue('probability-buttons') || '50',
        taskSet: getSelectedValue('stanag-taskset-buttons') || 'dri',
        mrtdMethod: mrtdMethod,
        netd: netd,
        atmosphere: atmosphere,
        dt0: dt0,
        bg: bg
    };
}

/* ---------------- Dashboard UI (presentation only) ---------------- */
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
        '<option value="' + i + '">' + t.icon + ' ' + t.label + '</option>'
    ).join('');
    if (Array.from(targetSel.options).some(o => o.value === prevTarget)) targetSel.value = prevTarget;
}

function renderChart() {
    if (!lastChartData) return;
    const { rows, v, prob, tasks } = lastChartData;
    const targetSel = document.getElementById('chart-target');
    const target = v.targets[parseInt(targetSel.value, 10)] || v.targets[0];
    const keys = { '50': 'r50', '70': 'r70', '90': 'r90' };
    const chartTasks = tasks.filter(t => ['Detection', 'Recognition', 'Identification'].indexOf(t.task) !== -1);
    const focals = v.focalLengths;
    const colors = ['#4f8cff', '#22d3ee', '#a78bfa', '#f59e0b', '#34d399', '#f472b6', '#facc15', '#60a5fa', '#fb7185'];
    const W = 720, left = 132, right = 96, top = 18, barH = 12, barGap = 3;
    const groupH = 20 + focals.length * (barH + barGap) + 6;
    const H = top + chartTasks.length * groupH + 26;
    const usable = W - left - right;

    let max = 0;
    focals.forEach(f => chartTasks.forEach(t => {
        const row = rows.find(r => r.target === target && r.f === f && r.task === t);
        const value = row ? row[keys[prob]] : NaN;
        if (isFinite(value) && value > max) max = value;
    }));

    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="D/R/I range comparison for all selected lenses">';
    [0, max / 2, max].forEach(tick => {
        const x = left + (max > 0 ? (tick / max) * usable : 0);
        svg += '<line x1="' + x + '" y1="' + (top - 6) + '" x2="' + x + '" y2="' + (H - 24) + '" stroke="var(--border)" stroke-dasharray="3 4"/>';
        svg += '<text x="' + x + '" y="' + (H - 8) + '" fill="var(--muted)" font-size="11" text-anchor="middle">' +
            (max > 0 ? tick.toFixed(2) + ' km' : '—') + '</text>';
    });

    chartTasks.forEach((t, ti) => {
        const gTop = top + ti * groupH;
        svg += '<text x="' + left + '" y="' + (gTop + 10) + '" fill="var(--text-soft)" font-size="11" font-weight="700">' +
            t.task.toUpperCase() + '</text>';
        focals.forEach((f, fi) => {
            const row = rows.find(r => r.target === target && r.f === f && r.task === t);
            const value = row ? row[keys[prob]] : NaN;
            const y = gTop + 16 + fi * (barH + barGap);
            const c = colors[fi % colors.length];
            const w = (isFinite(value) && max > 0) ? Math.max(2, (value / max) * usable) : 0;
            svg += '<rect x="' + left + '" y="' + y + '" width="' + usable + '" height="' + barH + '" rx="4" fill="var(--surface-3)" opacity="0.7"/>';
            svg += '<rect x="' + left + '" y="' + y + '" width="' + w + '" height="' + barH + '" rx="4" fill="' + c + '"/>';
            svg += '<text x="' + (left + w + 7) + '" y="' + (y + barH - 2) + '" fill="var(--text)" font-size="10" font-weight="600">' +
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

function initTheme() {
    const root = document.documentElement;
    const apply = theme => {
        root.dataset.theme = theme;
        document.getElementById('theme-dark').classList.toggle('active', theme === 'dark');
        document.getElementById('theme-light').classList.toggle('active', theme === 'light');
        try { localStorage.setItem('fov-theme', theme); } catch (e) { /* ignore */ }
    };
    apply(root.dataset.theme === 'light' ? 'light' : 'dark');
    document.getElementById('theme-dark').addEventListener('click', () => apply('dark'));
    document.getElementById('theme-light').addEventListener('click', () => apply('light'));
}

function initSteppers() {
    document.querySelectorAll('[data-step-target]').forEach(button => {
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

    const [width, height] = v.resolution;
    const pitchMM = v.pitch / 1000;
    const sigma = v.atmosphere.sigma;
    const prob = v.probability;
    const isStanag = v.mode === 'stanag';
    const tasks = (isStanag ? TASKS_STANAG : TASKS_LEGACY)[v.taskSet];
    const px = (t, p) => t['lp' + p] * 2;
    const lp = (t, p) => t['lp' + p];

    /* FOV / IFOV (spatial frequency in cycles per mrad) */
    const optics = v.focalLengths.map(f => {
        const hFov = 2 * Math.atan((width * pitchMM) / (2 * f)) * 180 / Math.PI;
        const vFov = 2 * Math.atan((height * pitchMM) / (2 * f)) * 180 / Math.PI;
        const dFov = 2 * Math.atan((Math.sqrt(width ** 2 + height ** 2) * pitchMM) / (2 * f)) * 180 / Math.PI;
        const ifovUrad = (pitchMM / f) * 1e6;
        const ifovMrad = ifovUrad / 1000;
        return { f: f, hFov: hFov, vFov: vFov, dFov: dFov, ifovUrad: ifovUrad, ifovMrad: ifovMrad, ifovRad: ifovUrad * 1e-6, cyPerMrad: 1 / (2 * ifovMrad) };
    });
    if (optics.some(o => !isFinite(o.hFov) || !isFinite(o.ifovUrad))) {
        showWarning('Invalid calculation result. Please check your inputs.');
        return;
    }

    /* Range in km for each model */
    function rangeKm(target, task, p, o) {
        const n = px(task, p);
        if (isStanag) {
            const c = curvesForFocal(v, o.f);
            return stanagRange(target.cd, lp(task, p), sigma || 0, v.dt0, c.h, c.v);
        }
        return target.cd / (n * o.ifovRad) / 1000;
    }

    /* ---- FOV table ---- */
    let fovHtml = '<div class="table-wrap"><table class="data"><thead><tr>' +
        '<th>Focal length</th><th>H FOV</th><th>V FOV</th><th>Diagonal FOV</th>' +
        '<th>IFOV (µrad)</th><th>IFOV (mrad)</th><th>Spatial freq.</th></tr></thead><tbody>';
    optics.forEach(o => {
        fovHtml += '<tr><td>' + fmtNumber(o.f) + ' mm</td>' +
            '<td>' + o.hFov.toFixed(2) + '°</td><td>' + o.vFov.toFixed(2) + '°</td><td>' + o.dFov.toFixed(2) + '°</td>' +
            '<td>' + o.ifovUrad.toFixed(2) + '</td><td>' + o.ifovMrad.toFixed(3) + '</td><td>' + o.cyPerMrad.toFixed(3) + ' cy/mrad</td></tr>';
    });
    fovHtml += '</tbody></table></div>';
    document.getElementById('result').innerHTML = fovHtml;

    if (isStanag) {
        const firstCurves = curvesForFocal(v, v.focalLengths[0]);
        const av1 = mrtdAverage(1, firstCurves.h, firstCurves.v);
        const srf01 = srfAverage(0.1, firstCurves.h, firstCurves.v);
        document.getElementById('mrtd-summary').textContent =
            (v.mrtdMethod === 'calculated'
                ? 'Calculated MRTD is modelled separately for each lens from NETD and sampling MTF. '
                : 'Measured MRTD curves apply to one system, so STANAG ranges are lens-independent. ') +
            'MRTDav at ' + fmtNumber(v.focalLengths[0]) + ' mm: ' + (isFinite(av1) ? av1.toFixed(4) : '—') +
            ' K at 1 cy/mrad · SRFav(0.1 K) = ' + (isFinite(srf01) ? srf01.toFixed(3) : '—') + ' cy/mrad.';
    } else {
        document.getElementById('mrtd-summary').textContent = 'MRTD data is used only in STANAG mode.';
    }

    const focusCls = p => p === prob ? ' class="focus-col"' : '';

    /* ---- Criteria shown once (compact: one cell per probability) ---- */
    let criteriaHtml = '<div class="table-wrap"><table class="data compact"><thead><tr>' +
        '<th>Task</th><th' + focusCls('50') + '>50%</th><th' + focusCls('70') + '>70% <span class="extension">ext.</span></th>' +
        '<th' + focusCls('90') + '>90% <span class="extension">ext.</span></th></tr></thead><tbody>';
    tasks.forEach(t => {
        const cell = p => fmtPx(t['lp' + p]) + ' <span class="tiny">lp → ' + fmtPx(px(t, p)) + ' px</span>';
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

    /* ---- Consolidated range table (one row per target × focal × task) ---- */
    let rows = [];
    v.targets.forEach(t => v.focalLengths.forEach(f => {
        const o = optics.find(x => x.f === f);
        tasks.forEach(task => {
            const r50 = rangeKm(t, task, '50', o);
            const r70 = rangeKm(t, task, '70', o);
            const r90 = rangeKm(t, task, '90', o);
            const rf = { '50': r50, '70': r70, '90': r90 }[prob];
            const tau = sigma !== null && isFinite(rf) ? Math.exp(-sigma * rf) : null;
            rows.push({ target: t, f: f, task: task, r50: r50, r70: r70, r90: r90, tau: tau });
        });
    }));
    /* ---- Compact range table: one row per target × lens, one cell per task ---- */
    let rangeHtml = '<div class="table-wrap"><table class="data compact"><thead><tr>' +
        '<th>Target</th><th>Focal</th>' +
        tasks.map(t => '<th' + focusCls('50') + '>' + t.task + ' <span class="tiny">50/70/90%</span></th>').join('') +
        '<th>τ @ ' + prob + '% <span class="tiny">' + tasks.map(t => t.task.charAt(0)).join('/') + '</span></th></tr></thead><tbody>';
    v.targets.forEach(t => {
        v.focalLengths.forEach((f, fi) => {
            const o = optics.find(x => x.f === f);
            const cell = task => ['50', '70', '90'].map(p => {
                const r = rangeKm(t, task, p, o);
                return '<span' + (p === prob ? ' class="focus-val"' : '') + '>' + fmtKm(r) + '</span>';
            }).join('<span class="sep">/</span>');
            const tauCell = tasks.map(task => {
                const r = rangeKm(t, task, prob, o);
                return (sigma !== null && isFinite(r)) ? Math.exp(-sigma * r).toFixed(2) : '—';
            }).join('<span class="sep">/</span>');
            let row = fi === 0
                ? '<td class="rowspan-cell" rowspan="' + v.focalLengths.length + '">' + t.icon + ' ' + t.label +
                    '<br><span class="dim">' + t.dim + ' · CD ' + t.cd.toFixed(2) + ' m</span></td>'
                : '';
            row += '<td>' + fmtNumber(f) + ' mm</td>';
            tasks.forEach(task => { row += '<td>' + cell(task) + '</td>'; });
            row += '<td>' + tauCell + '</td>';
            rangeHtml += '<tr>' + row + '</tr>';
        });
    });
    rangeHtml += '</tbody></table></div>';
    rangeHtml += '<p class="hint">' + (v.targets.length * v.focalLengths.length) +
        ' rows · each cell: 50% / 70% / 90% range (km, or m below 1 km) · highlighted value = selected probability · τ = exp(−σ·R) at the selected probability, in task order.</p>';
    document.getElementById('ranges-content').innerHTML = rangeHtml;

    updateSummary(v, rows, isStanag, sigma);
    lastChartData = { rows: rows, v: v, prob: prob, tasks: tasks };
    populateChartControls(v);
    renderChart();

    /* ---- STANAG report card ---- */
    const stanagTasks = TASKS_STANAG.dri;
    const det = stanagTasks[0], rec = stanagTasks[1], idn = stanagTasks[2];
    const reportFocal = optics[0];
    const refTarget = TARGETS.Stanag;
    const reportCurves = curvesForFocal(v, reportFocal.f);
    const stanagDet = stanagRange(refTarget.cd, lp(det, '50'), sigma || 0, v.dt0, reportCurves.h, reportCurves.v);
    const stanagRec = stanagRange(refTarget.cd, lp(rec, '50'), sigma || 0, v.dt0, reportCurves.h, reportCurves.v);
    const stanagIdn = stanagRange(refTarget.cd, lp(idn, '50'), sigma || 0, v.dt0, reportCurves.h, reportCurves.v);
    const reportHtml = '<div class="report-grid">' +
        '<div class="report-item"><div class="k">Nominal static detection range</div><div class="v">' + fmtKm(stanagDet) + '</div></div>' +
        '<div class="report-item"><div class="k">Nominal static recognition range</div><div class="v">' + fmtKm(stanagRec) + '</div></div>' +
        '<div class="report-item"><div class="k">Nominal static identification range</div><div class="v">' + fmtKm(stanagIdn) + '</div></div>' +
        '<div class="report-item"><div class="k">Transmission condition</div><div class="v">' + v.atmosphere.label + '</div></div>' +
        '<div class="report-item"><div class="k">Field of view (' + fmtNumber(reportFocal.f) + ' mm)</div><div class="v">' + reportFocal.hFov.toFixed(2) + '° × ' + reportFocal.vFov.toFixed(2) + '°</div></div>' +
        '<div class="report-item"><div class="k">IFOV / spatial frequency</div><div class="v">' + reportFocal.ifovMrad.toFixed(3) + ' mrad / ' + reportFocal.cyPerMrad.toFixed(3) + ' cy/mrad</div></div>' +
        '<div class="report-item"><div class="k">MRTD method</div><div class="v">' + v.mrtdMethod + '</div></div>' +
        '<div class="report-item"><div class="k">Reference target / ΔT₀</div><div class="v">' + refTarget.dim + ' · ' + fmtNumber(v.dt0) + ' K @ ' + fmtNumber(v.bg) + ' K</div></div>' +
        '</div>' +
        '<p class="hint">Ranges above always use the official 50% STANAG criteria (1/3/6 line pairs), the standard 2.3 × 2.3 m target and the selected transmission condition. The table above uses your chosen targets, focal lengths and criteria model.</p>';
    document.getElementById('report-content').innerHTML = reportHtml;

    /* ---- Method / reference (single, non-duplicated block) ---- */
    const methodHtml =
        '<h4>STANAG 4347 (Ed. 1), 18 July 1995 — scope</h4>' +
        '<p>Standardised criteria for nominal static range performance of thermal imaging systems against ground targets seen from the surface or slightly elevated positions. Static task: target in the field of view, no search, unlimited observer time. Valid where the MRTD concept is defined (properly sampled systems). Spectral bands 3–5 µm or 8–14 µm, or parts thereof.</p>' +
        '<h4>Standard conditions (para 6)</h4>' +
        '<p>Target size 2.3 × 2.3 m · ΔT₀ = 2 K between target and background, related to a 288 K black body · atmospheric transmission τ(R) = e<sup>−σR</sup> (R in km) with σ = 0.2 km⁻¹ (good) or 1.0 km⁻¹ (limited) · resolution criteria at 50% probability: detection 1, recognition 3, identification 6 line pairs per target.</p>' +
        '<h4>Annex A — performance procedure</h4>' +
        '<div class="formula">R<sub>det</sub>(km) = H·ν / 1 &nbsp;·&nbsp; R<sub>rec</sub>(km) = H·ν / 3 &nbsp;·&nbsp; R<sub>id</sub>(km) = H·ν / 6\nΔT(R) = ΔT₀ · e<sup>−σR</sup>\nH = target critical dimension (m), ν = spatial frequency (cycles/mrad)</div>' +
        '<p>Nominal ranges are the intersections of ΔT(R) with the transformed average-MRTD function. The calculator solves this intersection numerically by bisection.</p>' +
        '<h4>Annex B — average MRTD</h4>' +
        '<div class="formula">SRF<sub>h</sub>(ΔT), SRF<sub>v</sub>(ΔT) = inverses of MRTD<sub>h</sub>, MRTD<sub>v</sub>\nSRF<sub>av</sub>(ΔT) = √[ SRF<sub>h</sub>(ΔT) · SRF<sub>v</sub>(ΔT) ]</div>' +
        '<p>MRTD<sub>av</sub> is the inverse of SRF<sub>av</sub>; log–log interpolation is used between entered data points.</p>' +
        '<h4>Reporting (para 4)</h4>' +
        '<p>Nominal static D / R / I ranges in kilometres, each with transmission condition and field of view, and the method used to obtain MRTD (measured or calculated).</p>' +
        '<p class="note">70% and 90% values are non-STANAG extensions using typical target-transfer-probability scaling (×1.25, ×1.56). Johnson legacy mode uses the original 1/4/6.4 line-pair values and geometric range R = H/(n·IFOV). This tool does not replace full MRTD measurement or spectral atmospheric modelling.</p>';
    document.getElementById('method-content').innerHTML = methodHtml;

    /* ---- Downloadable report ---- */
    const lines = [];
    lines.push('EO/IR Sensor Performance Calculator — Results');
    lines.push('Generated: ' + new Date().toLocaleString());
    lines.push('Criteria model: ' + (isStanag ? 'STANAG 4347 Ed.1 (1/3/6 lp @50%)' : 'Johnson legacy (1/4/6.4 lp @50%)'));
    lines.push('Resolution: ' + width + 'x' + height + ' px; pitch: ' + fmtNumber(v.pitch) + ' µm');
    lines.push('Focal lengths (mm): ' + v.focalLengths.map(fmtNumber).join(', '));
    lines.push('Targets: ' + v.targets.map(t => t.label + ' (' + t.cd.toFixed(2) + ' m)').join(', '));
    lines.push('Probability focus: ' + prob + '%' + (prob !== '50' ? ' (non-STANAG extension)' : ''));
    lines.push('Task set: ' + (v.taskSet === 'dori' ? 'D/O/R/I' : 'D/R/I'));
    lines.push('Atmosphere: ' + v.atmosphere.label);
    lines.push('MRTD method: ' + v.mrtdMethod + '; ΔT0 = ' + fmtNumber(v.dt0) + ' K at ' + fmtNumber(v.bg) + ' K');
    lines.push('');
    lines.push('FOV/IFOV: ' + optics.map(o => fmtNumber(o.f) + 'mm ' + o.hFov.toFixed(2) + 'x' + o.vFov.toFixed(2) + 'deg ' + o.ifovMrad.toFixed(3) + 'mrad ' + o.cyPerMrad.toFixed(3) + 'cy/mrad').join(' | '));
    lines.push('');
    lines.push('Criteria: ' + tasks.map(t => t.task + ' ' + [t.lp50, t.lp70, t.lp90].map(fmtPx).join('/') + ' lp').join(' | '));
    lines.push('');
    lines.push('Target\tFocal(mm)\tTask\tR50(km)\tR70(km)\tR90(km)\ttau@focus');
    rows.forEach(r => lines.push([r.target.label, fmtNumber(r.f), r.task.task,
        isFinite(r.r50) ? r.r50.toFixed(3) : 'inf',
        isFinite(r.r70) ? r.r70.toFixed(3) : 'inf',
        isFinite(r.r90) ? r.r90.toFixed(3) : 'inf',
        r.tau === null ? '-' : r.tau.toFixed(3)].join('\t')));
    lines.push('');
    lines.push('STANAG reference report: D ' + fmtKm(stanagDet) + ', R ' + fmtKm(stanagRec) + ', I ' + fmtKm(stanagIdn) + '; ' + v.atmosphere.label + '; MRTD ' + v.mrtdMethod + '.');
    lastReport = lines.join('\r\n');
}

/* Show the selected model's line-pair criteria in the probability section */
function updateCriteriaHint() {
    const isStanag = (getSelectedValue('criteria-mode-buttons') || 'stanag') === 'stanag';
    document.getElementById('criteria-hint').textContent = isStanag
        ? 'STANAG 4347: 1 / 3 / 6 line pairs per target at 50%'
        : 'Johnson legacy: 1 / 4 / 6.4 line pairs per target at 50%';
    document.getElementById('probability-hint').textContent = isStanag
        ? 'STANAG specifies 50%; 70% and 90% are non-STANAG TTPF extensions.'
        : 'Johnson probabilities from typical TTPF scaling (×1.25, ×1.56).';
}

/* ---------------- Event wiring ---------------- */
['resolution-buttons', 'pixel-pitch-buttons', 'criteria-mode-buttons', 'probability-buttons', 'stanag-taskset-buttons', 'atmosphere-buttons', 'mrtd-method-buttons'].forEach(groupId => {
    document.getElementById(groupId).addEventListener('click', function (event) {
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
focalContainer.addEventListener('change', function (event) {
    if (event.target.type === 'checkbox') {
        event.target.closest('.chip').classList.toggle('selected', event.target.checked);
        recalculate();
    }
});
focalContainer.addEventListener('click', function (event) {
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
document.getElementById('fl-all').addEventListener('click', function () {
    focalContainer.querySelectorAll('input[type="checkbox"]').forEach(el => {
        el.checked = true;
        el.closest('.chip').classList.add('selected');
    });
    recalculate();
});
document.getElementById('fl-none').addEventListener('click', function () {
    focalContainer.querySelectorAll('input[type="checkbox"]').forEach(el => {
        el.checked = false;
        el.closest('.chip').classList.remove('selected');
    });
    recalculate();
});
document.getElementById('add-focal-length').addEventListener('click', function () {
    const input = document.getElementById('custom-focal-length');
    const err = validateRange(input.value, 0.1, 3000, 'mm');
    if (err) { showError('custom-focal-length', err); return; }
    clearError('custom-focal-length');
    const value = Math.round(parseFractional(input.value) * 1000) / 1000;
    const existing = FOCAL_LENGTHS.concat(customFocalLengths).find(v => Math.abs(v - value) < 1e-9);
    if (existing === undefined) { customFocalLengths.push(value); renderFocalChips(); }
    const chip = Array.from(focalContainer.querySelectorAll('.chip')).find(c => Math.abs(parseFloat(c.getAttribute('data-value')) - value) < 1e-9);
    if (chip) { chip.querySelector('input').checked = true; chip.classList.add('selected'); }
    input.value = '';
    recalculate();
});

document.getElementById('target-buttons').addEventListener('change', function (event) {
    if (event.target.type === 'checkbox') {
        event.target.closest('.chip').classList.toggle('selected', event.target.checked);
        recalculate();
    }
});
['target-size', 'atmosphere-visibility', 'dt0', 'bg-temp'].forEach(id => {
    document.getElementById(id).addEventListener('input', recalculate);
});
document.getElementById('mrtd-h-body').addEventListener('input', recalculate);
document.getElementById('mrtd-v-body').addEventListener('input', recalculate);
document.getElementById('netd').addEventListener('input', function () {
    const err = validateRange(this.value, 0.0001, 10, 'K');
    if (err) showError('netd', err); else clearError('netd');
    recalculate();
});
document.getElementById('generate-mrtd').addEventListener('click', function () {
    const err = validateRange(document.getElementById('netd').value, 0.0001, 10, 'K');
    if (err) { showError('netd', err); return; }
    clearError('netd');
    generateMrtd();
    recalculate();
});
document.getElementById('chart-target').addEventListener('change', renderChart);
document.getElementById('export-pdf').addEventListener('click', function () { window.print(); });
document.getElementById('calculate-button').addEventListener('click', recalculate);
document.getElementById('download-button').addEventListener('click', function () {
    if (!lastReport) recalculate();
    if (!lastReport) { alert('Nothing to download — please fix the highlighted input errors first.'); return; }
    const blob = new Blob([lastReport], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fov-dri-results.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

/* ---------------- Init ---------------- */
initTheme();
initSteppers();
updateCriteriaHint();
renderFocalChips();
renderTargetChips();
generateMrtd();
recalculate();

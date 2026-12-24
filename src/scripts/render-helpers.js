/* Shared DOM/render helpers for the tool pages (EO/IR and industrial). */
import { formatNumber } from '../lib/format.js';

export const fmt = (v, d = 2) => formatNumber(v, d);

export const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };

export const rows = (list) => list.map((cells) => '<tr>' + cells.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('');

export const table = (list) => { const el = document.getElementById('x-table'); if (el) el.innerHTML = rows(list); };

export const plot = (svg) => { const el = document.getElementById('x-plot'); if (el) el.innerHTML = svg; };

const escapeXml = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Decimals for axis ticks: enough to tell 4 ticks apart, none for wide integer ranges. */
const tickDigits = (span) => (span >= 40 ? 0 : span >= 4 ? 1 : 2);

/** Axis range padded to include zero when the data sits close to it. */
function axisRange(values) {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return [0, 1];
  let lo = Math.min(...finite);
  let hi = Math.max(...finite);
  if (lo > 0 && lo < hi * 0.5) lo = 0; // anchor positive data at zero
  if (hi < 0 && hi > lo * 0.5) hi = 0;
  if (lo === hi) { lo = lo === 0 ? 0 : lo - Math.abs(lo) * 0.5; hi = hi === 0 ? 1 : hi + Math.abs(hi) * 0.5; }
  return [lo, hi];
}

/**
 * Line chart.
 * @param {{label: string, color: string, pts: [number, number][]}[]} series
 * @param {string} xLabel
 * @param {{bands?: {from: number, to: number, color: string, label?: string}[]}} [opts]
 *   bands: shaded horizontal y ranges, e.g. acceptance limits.
 */
export function lineChart(series, xLabel, opts = {}) {
  const W = 560, H = 240, L = 50, R = 26, T = 12, B = 40;
  const xs = [], ys = [];
  for (const s of series) for (const [x, y] of s.pts) { xs.push(x); ys.push(y); }
  const [xmin, xmax] = axisRange(xs);
  let [ymin, ymax] = axisRange(ys);
  const bands = opts.bands ?? [];
  const X = (x) => L + ((x - xmin) / (xmax - xmin)) * (W - L - R);
  const Y = (y) => T + (1 - (y - ymin) / (ymax - ymin)) * (H - T - B);
  const clampY = (y) => Math.min(ymax, Math.max(ymin, y));
  let g = '';
  for (const band of bands) {
    const y1 = Y(clampY(band.to)), y0 = Y(clampY(band.from));
    if (y0 - y1 <= 0) continue;
    g += '<rect x="' + L + '" y="' + y1.toFixed(1) + '" width="' + (W - L - R) + '" height="' + (y0 - y1).toFixed(1) + '" fill="' + band.color + '" opacity="0.12"/>';
  }
  for (let i = 0; i <= 4; i++) {
    const xv = xmin + ((xmax - xmin) * i) / 4, yv = ymin + ((ymax - ymin) * i) / 4;
    g += '<line x1="' + X(xv) + '" y1="' + T + '" x2="' + X(xv) + '" y2="' + (H - B) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<line x1="' + L + '" y1="' + Y(yv) + '" x2="' + (W - R) + '" y2="' + Y(yv) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<text x="' + X(xv) + '" y="' + (H - B + 15) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + fmt(xv, tickDigits(xmax - xmin)) + '</text>';
    g += '<text x="' + (L - 6) + '" y="' + (Y(yv) + 3) + '" fill="var(--muted)" font-size="9.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + fmt(yv, tickDigits(ymax - ymin)) + '</text>';
  }
  if (ymin < 0 && ymax > 0) g += '<line x1="' + L + '" y1="' + Y(0) + '" x2="' + (W - R) + '" y2="' + Y(0) + '" stroke="var(--border-strong)"/>';
  for (const s of series) {
    const finite = s.pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    g += '<polyline fill="none" stroke="' + s.color + '" stroke-width="2" stroke-linejoin="round" points="' + finite.map(([x, y]) => X(x).toFixed(1) + ',' + Y(y).toFixed(1)).join(' ') + '"/>';
    // Point markers carry the exact value as a native hover tooltip.
    g += finite.map(([x, y]) => '<circle class="pt" cx="' + X(x).toFixed(1) + '" cy="' + Y(y).toFixed(1) + '" r="3" fill="' + s.color + '"><title>' +
      escapeXml(s.label + ': ' + fmt(y, 3) + ' at ' + xLabel + ' = ' + fmt(x, 3)) + '</title></circle>').join('');
  }
  g += '<text x="' + (W / 2) + '" y="' + (H - 4) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + escapeXml(xLabel) + '</text>';
  const legend = series.map((s) => '<span><i style="background:' + s.color + '"></i>' + escapeXml(s.label) + '</span>').join('') +
    bands.filter((b) => b.label).map((b) => '<span><i style="background:' + b.color + ';opacity:.35"></i>' + escapeXml(b.label) + '</span>').join('');
  const aria = series.map((s) => s.label).join(', ') + ' versus ' + xLabel;
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + escapeXml(aria) + '">' + g + '</svg><div class="chart-legend">' + legend + '</div>';
}

export function barChart(items) {
  const W = 560, rowH = 27, top = 10, labelW = 150, barMax = 300, valX = labelW + barMax + 10;
  const H = top + items.length * rowH + 8;
  const max = Math.max(0, ...items.map((i) => (isFinite(i.value) ? i.value : 0)));
  let g = '';
  items.forEach((item, i) => {
    const y = top + i * rowH;
    const w = max > 0 && isFinite(item.value) ? Math.max(2, (item.value / max) * barMax) : 0;
    g += '<text x="' + (labelW - 8) + '" y="' + (y + 15) + '" fill="var(--text-soft)" font-size="10.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + item.label + '</text>';
    g += '<rect x="' + labelW + '" y="' + y + '" width="' + (valX - labelW) + '" height="15" rx="4" fill="var(--surface-3)" opacity="0.7"/>';
    g += '<rect x="' + labelW + '" y="' + y + '" width="' + w.toFixed(1) + '" height="15" rx="4" fill="' + (item.color || 'var(--accent)') + '"/>';
    g += '<text x="' + (labelW + w + 7) + '" y="' + (y + 12) + '" fill="var(--text)" font-size="10.5" font-family="JetBrains Mono, monospace">' + (item.display ?? fmt(item.value, 2)) + '</text>';
  });
  const aria = 'Bar chart: ' + items.map((i) => i.label + ' ' + (i.display ?? fmt(i.value, 2))).join(', ');
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + escapeXml(aria) + '">' + g + '</svg>';
}

/* Shared DOM/render helpers for the tool pages (EO/IR and industrial). */

export const fmt = (v, d = 2) => {
  if (Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v < 0 ? '-∞' : '∞';
  if (Math.abs(v) < 1e-12) v = 0;
  if (v !== 0 && (Math.abs(v) >= 10000 || Math.abs(v) < 0.01)) return v.toExponential(2);
  return v.toFixed(d);
};

export const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };

export const rows = (list) => list.map((cells) => '<tr>' + cells.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('');

export const table = (list) => { const el = document.getElementById('x-table'); if (el) el.innerHTML = rows(list); };

export const plot = (svg) => { const el = document.getElementById('x-plot'); if (el) el.innerHTML = svg; };

export function lineChart(series, xLabel) {
  const W = 560, H = 240, L = 46, R = 12, T = 12, B = 40;
  let xmax = 0, ymax = 0;
  for (const s of series) for (const [x, y] of s.pts) { if (isFinite(x)) xmax = Math.max(xmax, x); if (isFinite(y)) ymax = Math.max(ymax, y); }
  if (!(xmax > 0)) xmax = 1;
  if (!(ymax > 0)) ymax = 1;
  const X = (x) => L + (x / xmax) * (W - L - R);
  const Y = (y) => T + (1 - y / ymax) * (H - T - B);
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const xv = (xmax * i) / 4, yv = (ymax * i) / 4;
    g += '<line x1="' + X(xv) + '" y1="' + T + '" x2="' + X(xv) + '" y2="' + (H - B) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<line x1="' + L + '" y1="' + Y(yv) + '" x2="' + (W - R) + '" y2="' + Y(yv) + '" stroke="var(--border)" stroke-dasharray="2 4"/>';
    g += '<text x="' + X(xv) + '" y="' + (H - B + 15) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + fmt(xv, Math.abs(xmax) < 1 ? 2 : 1) + '</text>';
    g += '<text x="' + (L - 6) + '" y="' + (Y(yv) + 3) + '" fill="var(--muted)" font-size="9.5" text-anchor="end" font-family="JetBrains Mono, monospace">' + fmt(yv, 2) + '</text>';
  }
  for (const s of series) {
    const pts = s.pts.filter(([x, y]) => isFinite(x) && isFinite(y)).map(([x, y]) => X(x).toFixed(1) + ',' + Y(y).toFixed(1)).join(' ');
    g += '<polyline fill="none" stroke="' + s.color + '" stroke-width="2" stroke-linejoin="round" points="' + pts + '"/>';
  }
  g += '<text x="' + (W / 2) + '" y="' + (H - 4) + '" fill="var(--muted)" font-size="9.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + xLabel + '</text>';
  const legend = series.map((s) => '<span><i style="background:' + s.color + '"></i>' + s.label + '</span>').join('');
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Chart">' + g + '</svg><div class="chart-legend">' + legend + '</div>';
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
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Bar chart">' + g + '</svg>';
}

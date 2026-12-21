import { initSystemPanel } from './system-panel.js';
import { initToolSettings } from './tool-settings.js';
import { dataRate, storageGb, hoursToFillTb } from '../lib/tools.js';

const num = (id, fallback) => {
  const el = document.getElementById(id);
  const n = el && el.value.trim() !== '' ? Number(el.value) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const fmt = (v, d = 2) => {
  if (!Number.isFinite(v)) return '∞';
  if (v !== 0 && (Math.abs(v) >= 10000 || Math.abs(v) < 0.01)) return v.toExponential(2);
  return v.toFixed(d);
};

let system = null;

function render(sys) {
  if (sys) system = sys;
  if (!system) return;
  const bitDepth = Number(document.getElementById('dr-depth').value) || 12;
  const fps = Math.max(0.01, num('dr-fps', 30));
  const compression = Math.max(1, num('dr-compression', 1));
  const overhead = Math.max(0, num('dr-overhead', 0)) / 100;
  const minutes = Math.max(0, num('dr-duration', 60));

  const d = dataRate({ width: system.width, height: system.height, bitDepth, fps, compression, overhead });
  const seconds = minutes * 60;
  const storage = storageGb(d.payloadMbps, seconds);
  const tbPerHour = storageGb(d.payloadMbps, 3600) / 1000;
  const hoursToOneTb = hoursToFillTb(d.payloadMbps);
  const frames = Math.round(fps * seconds);

  document.getElementById('dr-mp').textContent = d.megapixels.toFixed(2) + ' MP';
  document.getElementById('dr-raw').textContent = fmt(d.rawMbps, 1);
  document.getElementById('dr-payload').textContent = fmt(d.payloadMbps, 1);
  document.getElementById('dr-storage').textContent = fmt(storage, 2) + ' GB';
  document.getElementById('dr-mb-s').textContent = fmt(d.payloadMBps, 2) + ' MB/s';
  document.getElementById('dr-frames').textContent = frames.toLocaleString();

  document.getElementById('dr-table').innerHTML = [
    ['Bits per frame (payload)', fmt(d.bitsPerFrame, 0) + ' bit'],
    ['Bytes per frame', fmt(d.bytesPerFrame / 1e6, 2) + ' MB'],
    ['Raw bitrate', fmt(d.rawMbps, 2) + ' Mbps'],
    ['Payload bitrate', fmt(d.payloadMbps, 2) + ' Mbps'],
    ['Storage for capture', fmt(storage, 2) + ' GB'],
    ['Storage per hour', fmt(tbPerHour, 3) + ' TB/h'],
    ['Time to fill 1 TB', Number.isFinite(hoursToOneTb) ? hoursToOneTb.toFixed(2) + ' h' : '∞'],
  ].map(([k, v]) => '<tr><td>' + k + '</td><td>' + v + '</td></tr>').join('');
}

initToolSettings('data-rate', ['dr-depth', 'dr-fps', 'dr-compression', 'dr-overhead', 'dr-duration']);
const panel = initSystemPanel(render);
system = panel.get();
['dr-depth', 'dr-fps', 'dr-compression', 'dr-overhead', 'dr-duration'].forEach((id) => {
  document.getElementById(id)?.addEventListener('input', () => render());
});

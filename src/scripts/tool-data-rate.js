import { initSystemPanel } from './system-panel.js';
import { inputNumber as num } from '../lib/inputs.js';
import { initToolSettings } from './tool-settings.js';
import { dataRate, storageGb, hoursToFillTb } from '../lib/tools.js';
import { formatNumber } from '../lib/format.js';
import { explain } from './explain.js';

const fmt = (v, d = 2) => formatNumber(v, d);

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
  explain([
    [system.width + ' × ' + system.height + ' × ' + bitDepth + ' bit × ' + fmt(fps, 1) + ' fps', fmt(d.rawMbps, 2) + ' Mbps'],
    [fmt(d.rawMbps, 2) + ' / ' + fmt(compression, 2) + ' × (1 + ' + fmt(overhead, 3) + ')', fmt(d.payloadMbps, 2) + ' Mbps'],
    [fmt(d.payloadMbps, 2) + ' Mbps × ' + fmt(seconds, 0) + ' s / 8', fmt(storage, 2) + ' GB'],
    [fmt(fps, 1) + ' fps × ' + fmt(seconds, 0) + ' s', frames.toLocaleString() + ' frames'],
  ]);
}

initToolSettings('data-rate', ['dr-depth', 'dr-fps', 'dr-compression', 'dr-overhead', 'dr-duration']);
const panel = initSystemPanel(render);
system = panel.get();
['dr-depth', 'dr-fps', 'dr-compression', 'dr-overhead', 'dr-duration'].forEach((id) => {
  document.getElementById(id)?.addEventListener('input', () => render());
});

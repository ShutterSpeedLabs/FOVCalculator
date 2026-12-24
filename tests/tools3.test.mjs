import { test } from 'node:test';
import assert from 'node:assert/strict';
import { radianceContrast, netdFromDetector, athermalization, LENS_MATERIALS, gsdFootprint, giqe4, giqe5, ttpf, ttpRange, losBudget, latencyBudget, errorBudget } from '../src/lib/tools3.js';

const close = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, (msg ?? '') + ' ' + a + ' vs ' + b);

test('NETD: band radiance contrast and the classic NETD equation', () => {
  // 8–12 µm at 300 K: ≈ 6.3×10⁻⁵ W/(cm²·sr·K); 3–5 µm: ≈ 6.8×10⁻⁶ (hand estimate within 10 %).
  close(radianceContrast(300, 8, 12), 6.4e-5, 0.1, 'LWIR');
  close(radianceContrast(300, 3, 5), 7e-6, 0.1, 'MWIR');
  const r = netdFromDetector({ dStar: 1e11, pitchUm: 15, fNumber: 4, tIntMs: 5, transmission: 0.8, l1Um: 3, l2Um: 5 });
  assert.equal(r.bandwidthHz, 100);
  // 4·N²·√Δf / (π·τ·√A·D*·∂L/∂T) evaluated by hand with ∂L/∂T from the same function.
  close(r.netdK, (4 * 16 * 10) / (Math.PI * 0.8 * 15e-4 * 1e11 * r.dLdT), 1e-12);
  // Doubling D* halves NETD; N² scaling with f-number.
  const base = { pitchUm: 15, tIntMs: 5, l1Um: 3, l2Um: 5 };
  close(netdFromDetector({ ...base, dStar: 2e11, fNumber: 4 }).netdK, r.netdK / 2, 1e-9);
  close(netdFromDetector({ ...base, dStar: 1e11, fNumber: 2 }).netdK, r.netdK / 4, 1e-9);
});

test('athermalization: germanium thermal glass constant and focus shift', () => {
  const ge = LENS_MATERIALS.ge;
  const a = athermalization({ focalMm: 112.5, deltaTK: 40, n: ge.n, dndt: ge.dndt, alphaLens: ge.alpha, alphaHousing: 0, fNumber: 1.5, wavelengthUm: 10 });
  close(a.tgc, 5.9e-6 - 396e-6 / 3.003, 1e-12, 'TGC');
  close(a.focalShiftMm, -0.567, 0.005, 'focal shift'); // 112.5 · 40 · (−126×10⁻⁶)
  close(a.depthOfFocusMm, 0.045, 1e-9, 'DoF ±2λN²');
  assert.ok(a.ratio > 10);
  // An aluminium housing makes it worse (moves the detector the other way).
  const al = athermalization({ focalMm: 112.5, deltaTK: 40, n: ge.n, dndt: ge.dndt, alphaLens: ge.alpha, alphaHousing: 23.6e-6, fNumber: 1.5, wavelengthUm: 10 });
  assert.ok(Math.abs(al.defocusMm) > Math.abs(a.defocusMm));
});

test('GSD & footprint: nadir and oblique geometry', () => {
  const nadir = gsdFootprint({ altitudeM: 1000, lookDeg: 0, pitchUm: 12, focalMm: 35, width: 640, height: 512, groundSpeedMs: 50 });
  close(nadir.gsdNadirM, 1000 * 12e-6 / 35e-3, 1e-12);
  close(nadir.groundFarM, -nadir.groundNearM, 1e-12);
  close(nadir.coverageKm2PerH, nadir.swathM * 50 * 3600 / 1e6, 1e-12);
  const obl = gsdFootprint({ altitudeM: 1000, lookDeg: 60, pitchUm: 12, focalMm: 35, width: 640, height: 512 });
  close(obl.slantM, 2000, 1e-12);
  close(obl.gsdAlongM, 2 * obl.gsdCrossM, 1e-12); // 1/cos 60°
  close(obl.gsdGeoMeanM, Math.SQRT2 * obl.gsdCrossM, 1e-12);
});

test('GIQE 4 and 5: published forms evaluated by hand', () => {
  // 0.3 m = 11.81 in; GIQE 4, RER ≥ 0.9
  const g4 = 10.251 - 3.32 * Math.log10(0.3 / 0.0254) + 1.559 * Math.log10(0.95) - 0.656 * 1 - 0.344 * 10 / 50;
  close(giqe4({ gsdM: 0.3, rer: 0.95, overshootH: 1, noiseGainG: 10, snr: 50 }), g4, 1e-12);
  // RER < 0.9 switches to a = 3.16, b = 2.817
  const low = 10.251 - 3.16 * Math.log10(0.3 / 0.0254) + 2.817 * Math.log10(0.6) - 0.656 - 0.344 * 10 / 50;
  close(giqe4({ gsdM: 0.3, rer: 0.6, overshootH: 1, noiseGainG: 10, snr: 50 }), low, 1e-12);
  // GIQE 5 with metric GSD; the inch form uses 9.57 = 4.274 − 3.32·log10(0.0254)
  close(4.274 - 3.32 * Math.log10(0.0254), 9.57, 0.001, 'constant');
  const lr = Math.log10(0.95);
  close(giqe5({ gsdM: 0.3, rer: 0.95, snr: 50 }), 4.274 - 3.32 * Math.log10(0.3) + 3.32 * (1 - Math.exp(-1.9 / 50)) * lr - 2 * lr ** 4 - 1.8 / 50, 1e-12);
  // Halving the GSD adds one NIIRS level (3.32 · log10 2 ≈ 1).
  close(giqe5({ gsdM: 0.15, rer: 0.95, snr: 50 }) - giqe5({ gsdM: 0.3, rer: 0.95, snr: 50 }), 1, 0.01);
});

test('TTP: probability function and range ordering', () => {
  // NV-IPM TTPF: E = 1.51 + 0.24·(V/V50)
  assert.equal(ttpf(10, 10), 0.5);
  close(ttpf(20, 10), 2 ** 1.99 / (1 + 2 ** 1.99), 1e-12);
  close(ttpf(5, 10), 0.5 ** 1.63 / (1 + 0.5 ** 1.63), 1e-12);
  const sys = { netd: 0.05, pitchUm: 12, focalMm: 35, cdM: 2.3, deltaT0: 2, sigmaPerKm: 0.2 };
  const det = ttpRange({ ...sys, v50: 2 }).rangeFor(0.5);
  const id = ttpRange({ ...sys, v50: 13 });
  const r50 = id.rangeFor(0.5);
  assert.ok(det > r50, 'detection beyond identification');
  close(id.at(r50).p, 0.5, 0.01);
  assert.ok(id.rangeFor(0.9) < r50 && id.rangeFor(0.1) > r50);
  // A better (lower) NETD extends the range.
  assert.ok(ttpRange({ ...sys, netd: 0.02, v50: 13 }).rangeFor(0.5) > r50);
});

test('LOS, latency and error budgets', () => {
  const los = losBudget({ termsUrad: [30, 40], pitchUm: 12, focalMm: 35 });
  assert.equal(los.rssUrad, 50);
  assert.equal(los.worstCaseUrad, 70);
  close(los.jitterMtfNyquist, Math.exp(-2 * Math.PI ** 2 * 50 ** 2 / (2 * los.ifovUrad) ** 2), 1e-12);
  close(los.largestShare, 0.64, 1e-12);
  const lat = latencyBudget({ exposureMs: 10, readoutMs: 8, ispMs: 5, encodeMs: 10, linkMs: 20, decodeMs: 8, displayHz: 60, panelMs: 5, rateDegPerSec: 10, ifovMrad: 0.343 });
  close(lat.totalMs, 5 + 8 + 5 + 10 + 20 + 8 + (1000 / 60 / 2 + 5), 1e-12);
  close(lat.lagMrad, (10 * Math.PI / 180) * 1000 * lat.totalMs / 1000, 1e-12);
  const eb = errorBudget({ terms: [3, 4], requirement: 6 });
  assert.equal(eb.rss, 5);
  assert.equal(eb.worst, 7);
  close(eb.marginRss, 1 / 6, 1e-12);
  assert.ok(eb.marginWorst < 0);
  close(eb.equalAllocation, 6 / Math.SQRT2, 1e-12);
});

test('TTP: tabulated TTP(ΔT) matches direct integration where it matters', async () => {
  const { ttpMetric } = await import('../src/lib/tools3.js');
  const { mrtdCurvesFromNetd } = await import('../src/lib/math.js');
  for (const [netd, pitch, focal, dt0, sig] of [[0.05, 12, 35, 2, 0.3], [0.02, 17, 100, 4, 0.2], [0.1, 10, 19, 1, 0.5]]) {
    const v50 = 8.1;
    const fast = ttpRange({ netd, pitchUm: pitch, focalMm: focal, cdM: 2.3, deltaT0: dt0, sigmaPerKm: sig, v50 });
    const c = mrtdCurvesFromNetd(netd, pitch, focal);
    const mrt = c.h.map((p, i) => ({ nu: p.nu, dt: Math.sqrt(p.dt * c.v[i].dt) }));
    const pDirect = (r) => ttpf((ttpMetric(dt0 * Math.exp(-sig * r), mrt, 200, fast.nyquist) * 2.3) / r, v50);
    // R50 by direct integration (log bisection)
    let lo = 0.001, hi = 1000;
    for (let i = 0; i < 60; i++) { const mid = Math.sqrt(lo * hi); if (pDirect(mid) > 0.5) lo = mid; else hi = mid; }
    close(fast.rangeFor(0.5), Math.sqrt(lo * hi), 0.005, 'R50');
    for (let r = 0.05; r < 40; r *= 1.2) assert.ok(Math.abs(fast.at(r).p - pDirect(r)) < 0.001, 'P at ' + r);
  }
});

test('TTPF stays finite when V is far above V50', () => {
  assert.equal(ttpf(1e6, 2), 1);
  assert.ok(ttpf(1e-6, 2) < 1e-6);
  assert.ok(Number.isFinite(ttpRange({ netd: 0.05, pitchUm: 12, focalMm: 35, cdM: 3.1, deltaT0: 4, sigmaPerKm: 0.2, v50: 2 }).rangeFor(0.5)));
});

test('CTF chain: eye CTF, turbulence MTF and range trends', async () => {
  const { eyeCtf, turbulenceMtf, systemMtfChain, ttpCtfRange } = await import('../src/lib/tools3.js');
  // Eye CTF hand calculation (NV-IPM eq. 10–14) at ξ = 3 cy/deg, L = 34 cd/m², w = 2°, two eyes.
  const L = 34, xi = 3, w = 2;
  const a = (540 * (1 + 0.7 / L) ** -0.2) / (1 + 12 / (w * (1 + xi / 3) ** 2));
  const b = 0.3 * (1 + 100 / L) ** 0.15;
  close(eyeCtf(xi, L, w, 2), 1 / (a * xi * Math.exp(-b * xi) * Math.sqrt(1 + 0.06 * Math.exp(b * xi))), 1e-12);
  close(eyeCtf(xi, L, w, 1), Math.SQRT2 * eyeCtf(xi, L, w, 2), 1e-12); // one eye: √2 worse
  assert.ok(eyeCtf(xi, 300, w) < eyeCtf(xi, 3, w), 'brighter display → lower threshold');
  // Minimum threshold near a few cycles/degree, around 0.5–1 % for a bright display.
  const minCtf = Math.min(...Array.from({ length: 200 }, (_, i) => eyeCtf(0.1 + i * 0.1, 100, 10)));
  assert.ok(minCtf > 0.001 && minCtf < 0.02, 'min CTF ' + minCtf); // Barten peak sensitivity ≈ 500 → ≈ 0.2 %
  // Turbulence MTF hand calculation and limits
  const t = turbulenceMtf(2000, 1e-13, 10e-6, 5000, 0.0292);
  close(t, Math.exp(-57.4 * 0.375 * 2000 ** (5 / 3) * 1e-13 * (10e-6) ** (-1 / 3) * 5000 * (1 - 0.5 * ((10e-6 * 2000) / 0.0292) ** (1 / 3))), 1e-12);
  assert.equal(turbulenceMtf(2000, 0, 10e-6, 5000, 0.03), 1);
  assert.equal(systemMtfChain(0, { focalMm: 35, fNumber: 1.2, wavelengthUm: 10, pitchUm: 12 }), 1);
  // Range trends
  const base = { focalMm: 35, fNumber: 1.2, wavelengthUm: 10, pitchUm: 12, height: 480, cdM: 3.1, contrast0: 0.2, sigmaPerKm: 0.2, luminance: 34, displayHeightMm: 150, viewDistanceMm: 500, nEyes: 2, v50: 13 };
  const r = ttpCtfRange(base);
  const r50 = r.rangeFor(0.5);
  assert.ok(Number.isFinite(r50) && r50 > 0.1 && r50 < 50, 'R50 ' + r50);
  close(r.at(r50).p, 0.5, 0.01);
  assert.ok(ttpCtfRange({ ...base, cn2: 1e-12 }).rangeFor(0.5) < r50, 'strong turbulence shortens range');
  assert.ok(ttpCtfRange({ ...base, luminance: 2 }).rangeFor(0.5) < r50, 'dim display shortens range');
  assert.ok(ttpCtfRange({ ...base, contrastMode: 'agc' }).rangeFor(0.5) >= r50, 'gain-held contrast is not worse');
  assert.ok(ttpCtfRange({ ...base, v50: 2 }).rangeFor(0.5) > r50, 'detection beyond identification');
});

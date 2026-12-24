import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFractional, validateRange, validateResolution, opticsFor,
  mrtdCurvesFromNetd, srf, srfAverage, mrtdAverage, stanagRange, compute,
  TARGETS, sortedCurve, logInterp, parseResolution, fmtNumber, fmtPx, fmtKm,
} from '../src/lib/math.js';

test('parseFractional accepts decimals, fractions and vulgar fractions', () => {
  assert.equal(parseFractional('12.5'), 12.5);
  assert.equal(parseFractional('12 1/2'), 12.5);
  assert.equal(parseFractional('3/4'), 0.75);
  assert.equal(parseFractional('½'), 0.5);
  assert.equal(parseFractional('2½'), 2.5);
  assert.equal(parseFractional('35 mm'), 35);
  assert.equal(parseFractional('100 µm'), 100);
  assert.ok(Number.isNaN(parseFractional('abc')));
  assert.ok(Number.isNaN(parseFractional('1 1/0')));
  assert.ok(Number.isNaN(parseFractional('')));
});

test('validateRange and validateResolution report errors', () => {
  assert.equal(validateRange('12', 0.1, 100, 'µm'), null);
  assert.match(validateRange('0.01', 0.1, 100, 'µm'), /at least/);
  assert.match(validateRange('101', 0.1, 100, 'µm'), /at most/);
  assert.match(validateRange('x', 0.1, 100, 'µm'), /valid number/);
  assert.equal(validateResolution('1920x1080'), null);
  assert.equal(validateResolution('1920×1080'), null);
  assert.match(validateResolution('1920'), /WidthxHeight/);
  assert.match(validateResolution('1.5x2'), /whole numbers/);
  assert.match(validateResolution('0x100'), /positive/);
});

test('opticsFor matches known 640x480 @ 12 µm / 35 mm values', () => {
  const [o] = opticsFor([640, 480], 12, [35]);
  assert.ok(Math.abs(o.hFov - 12.52) < 0.01);
  assert.ok(Math.abs(o.vFov - 9.41) < 0.01);
  assert.ok(Math.abs(o.dFov - 15.62) < 0.01);
  assert.ok(Math.abs(o.ifovUrad - 342.857) < 0.01);
  assert.ok(Math.abs(o.ifovMrad - 0.342857) < 0.001);
  assert.ok(Math.abs(o.cyPerMrad - 1.45833) < 0.001);
});

test('MRTD curve from NETD is sampling limited and monotonic', () => {
  const { h, v } = mrtdCurvesFromNetd(0.05, 12, 35);
  assert.equal(h.length, 6);
  const nuC = 1 / (2 * (12 / 1000 / 35 * 1000));
  const at1 = h.find((p) => Math.abs(p.nu - nuC) < 1e-9);
  assert.ok(at1, 'curve contains Nyquist point');
  assert.ok(Math.abs(at1.dt - 0.1) < 1e-9, 'MRTD at νc = 2·NETD');
  const sorted = sortedCurve(h);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].dt > sorted[i - 1].dt);
  // vertical curve is slightly steeper (0.9·νc)
  const vAt1 = v.find((p) => Math.abs(p.nu - nuC) < 1e-9);
  assert.ok(vAt1.dt > at1.dt);
});

test('srf inverts MRTD and srfAverage is the geometric mean', () => {
  const curve = [{ nu: 1, dt: 0.1 }, { nu: 2, dt: 0.2 }, { nu: 4, dt: 0.4 }];
  // log–log interpolation between (0.1,1) and (0.2,2): doubling ΔT doubles ν
  assert.ok(Math.abs(srf(curve, 0.2) - 2) < 1e-9);
  const mid = srf(curve, Math.sqrt(0.1 * 0.2));
  assert.ok(mid > 1 && mid < 2);
  const avg = srfAverage(0.2, curve, curve);
  assert.ok(Math.abs(avg - 2) < 1e-9);
});

test('mrtdAverage is the inverse of the geometric-mean SRF', () => {
  const h = [{ nu: 1, dt: 0.1 }, { nu: 2, dt: 0.2 }, { nu: 4, dt: 0.4 }];
  const v = [{ nu: 1, dt: 0.12 }, { nu: 2, dt: 0.24 }, { nu: 4, dt: 0.48 }];
  const nu = 2;
  const dt = mrtdAverage(nu, h, v);
  // The average SRF found at that ΔT should map back to nu.
  assert.ok(Math.abs(srfAverage(dt, h, v) - nu) / nu < 0.01);
});

test('stanagRange solves the ΔT(R) = MRTDav(n·R/H) intersection', () => {
  const h = [{ nu: 0.5, dt: 0.1 }, { nu: 1, dt: 0.2 }, { nu: 2, dt: 0.4 }, { nu: 4, dt: 0.8 }];
  const H = 2.3, n = 1, sigma = 0.2, dt0 = 2;
  const R = stanagRange(H, n, sigma, dt0, h, h);
  assert.ok(isFinite(R) && R > 0);
  const lhs = dt0 * Math.exp(-sigma * R);
  const rhs = mrtdAverage((n * R) / H, h, h);
  assert.ok(Math.abs(lhs - rhs) / lhs < 1e-3);
});

test('stanagRange returns Infinity when threshold is never reached within range', () => {
  // MRTD stays far below ΔT₀ for any range → no intersection → unbounded
  const h = [{ nu: 0.001, dt: 0.001 }, { nu: 0.01, dt: 0.001 }];
  const R = stanagRange(2.3, 1, 0, 2, h, h);
  assert.equal(R, Infinity);
});

test('stanagRange returns 0 when threshold already exceeds contrast at zero range', () => {
  const h = [{ nu: 0.1, dt: 50 }, { nu: 1, dt: 100 }];
  const R = stanagRange(2.3, 1, 0.2, 0.5, h, h);
  assert.equal(R, 0);
});

test('compute produces every target × lens × task row', () => {
  const { h, v } = mrtdCurvesFromNetd(0.05, 12, 35);
  const res = compute({
    width: 640, height: 480, pitch: 12,
    focalLengths: [25, 35],
    targets: [
      { key: 'HumanHeight', label: 'Human (1.8 m)', dim: '1.8 m', cd: 1.8, icon: 'human' },
      { key: 'Stanag', label: 'STANAG reference (2.3 m)', dim: '2.3 × 2.3 m', cd: 2.3, icon: 'target' },
    ],
    mode: 'stanag', probability: '50', taskSet: 'dri', mrtdMethod: 'calculated',
    netd: 0.05, mrtdH: h, mrtdV: v, sigma: 0.2, dt0: 2, bg: 288,
  });
  assert.equal(res.rows.length, 2 * 2 * 3);
  assert.equal(res.optics.length, 2);
  assert.ok(isFinite(res.stanagReport.detection));
  assert.ok(res.stanagReport.detection > res.stanagReport.recognition);
  assert.ok(res.stanagReport.recognition > res.stanagReport.identification);
  res.rows.forEach((r) => {
    assert.ok(isFinite(r.r50) && r.r50 >= r.r70 - 1e-9 && r.r70 >= r.r90 - 1e-9);
    if (isFinite(r.r50)) assert.ok(Math.abs(r.tau - Math.exp(-0.2 * r.r50)) < 1e-12);
  });
});

test('compute Johnson legacy range is H/(n·IFOV) and tau is null without atmosphere', () => {
  const res = compute({
    width: 640, height: 480, pitch: 12,
    focalLengths: [35],
    targets: [{ key: 'HumanHeight', label: 'Human (1.8 m)', dim: '1.8 m', cd: 1.8, icon: 'human' }],
    mode: 'legacy', probability: '50', taskSet: 'dri', mrtdMethod: 'calculated',
    netd: 0.05, mrtdH: [], mrtdV: [], sigma: null, dt0: 2, bg: 288,
  });
  const det = res.rows.find((r) => r.task.task === 'Detection');
  const expected = 1.8 / (2 * 342.857e-6) / 1000;
  assert.ok(Math.abs(det.r50 - expected) < 0.01);
  assert.equal(det.tau, null);
  assert.equal(TARGETS.Stanag.cd, 2.3);
});

test('logInterp rejects non-positive or non-finite x', () => {
  assert.ok(Number.isNaN(logInterp([1, 2], [10, 20], 0)));
  assert.ok(Number.isNaN(logInterp([1, 2], [10, 20], -1)));
  assert.ok(Number.isNaN(logInterp([1, 2], [10, 20], NaN)));
  assert.equal(logInterp([1], [10], 5), 10);
});

test('srf needs at least two points', () => {
  assert.ok(Number.isNaN(srf([{ nu: 1, dt: 0.1 }], 0.1)));
  assert.ok(Number.isNaN(srf([], 0.1)));
});

test('stanagRange handles degenerate MRTD curves', () => {
  const h = [{ nu: 1, dt: 0.1 }, { nu: 2, dt: 0.2 }];
  assert.equal(stanagRange(2.3, 1, 0.2, 2, [], []), Infinity);
  assert.equal(stanagRange(2.3, 1, 0.2, 2, h, []), Infinity);
});

test('compute requires at least one focal length', () => {
  assert.throws(() => compute({
    width: 640, height: 480, pitch: 12, focalLengths: [], targets: [],
    mode: 'stanag', probability: '50', taskSet: 'dri', mrtdMethod: 'calculated',
    netd: 0.05, mrtdH: [], mrtdV: [], sigma: null, dt0: 2, bg: 288,
  }), /at least one focal length/);
});

test('parseResolution and the formatters', () => {
  assert.deepEqual(parseResolution('1920x1080'), [1920, 1080]);
  assert.deepEqual(parseResolution(' 640 × 480 '), [640, 480]);
  assert.equal(fmtNumber(12.3456), '12.346');
  assert.equal(fmtNumber(3), '3');
  assert.equal(fmtPx(0.343), '0.34');
  assert.equal(fmtKm(0.5), '500 m');
  assert.equal(fmtKm(2), '2.00 km');
  assert.equal(fmtKm(Infinity), '—');
});

test('fast MRTDav matches the reference bisection everywhere, including ν = 0', async () => {
  const { makeMrtdAverage, mrtdAverageBisection } = await import('../src/lib/math.js');
  const curves = [
    mrtdCurvesFromNetd(0.05, 12, 35),
    { h: [{ nu: 0.2, dt: 0.03 }, { nu: 0.8, dt: 0.1 }, { nu: 1.6, dt: 0.6 }, { nu: 2.1, dt: 2.5 }], v: [{ nu: 0.15, dt: 0.04 }, { nu: 0.7, dt: 0.15 }, { nu: 1.4, dt: 0.9 }, { nu: 1.9, dt: 3 }] },
  ];
  for (const c of curves) {
    const fast = makeMrtdAverage(c.h, c.v);
    assert.ok(Math.abs(fast(0) - mrtdAverageBisection(0, c.h, c.v)) / mrtdAverageBisection(0, c.h, c.v) < 1e-9);
    for (let k = -3; k <= 2; k += 0.05) {
      const nu = 10 ** k;
      const ref = mrtdAverageBisection(nu, c.h, c.v);
      assert.ok(Math.abs(fast(nu) - ref) / ref < 1e-9, 'ν = ' + nu);
    }
  }
});

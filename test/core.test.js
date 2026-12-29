const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');

function picture(w, h, fn) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = fn(x, y), i = (y * w + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  return d;
}
const noisy = (w, h) => { const r = C.rng(7); return picture(w, h, () => r() * 255); };
const settings = (o) => ({ ...C.defaults(), ...o });

test('analyse measures brightness and contrast, covering partial edge blocks', () => {
  const b = C.analyse(picture(20, 10, (x) => (x < 10 ? 0 : 200)), 20, 10, 8);
  assert.equal(b.length, 6);
  assert.equal(b[0].brightness, 0);
  assert.equal(b[0].contrast, 0);
  assert.ok(b[1].contrast > 50);
  assert.ok(Math.abs(b[2].brightness - 200) < 0.01);
});

test('a flat picture gives no contrast points', () => {
  const b = C.analyse(picture(64, 64, () => 128), 64, 64, 8);
  for (const threshold of [0, 30]) for (const mode of ['contrast', 'combined'])
    assert.deepEqual(C.placePoints(b, settings({ mode, threshold })), []);
});

test('bright and dark modes pick opposite sides', () => {
  const b = C.analyse(picture(64, 64, (x) => (x < 32 ? 0 : 255)), 64, 64, 8);
  const o = { threshold: 50, minDistance: 0 };
  assert.ok(C.placePoints(b, settings({ ...o, mode: 'bright' })).every((p) => p.x > 32));
  assert.ok(C.placePoints(b, settings({ ...o, mode: 'dark' })).every((p) => p.x < 32));
});

test('points respect the count limit and minimum distance', () => {
  const b = C.analyse(noisy(400, 400), 400, 400, 8);
  const pts = C.placePoints(b, settings({ threshold: 0, maxPoints: 25, minDistance: 40 }));
  assert.equal(pts.length, 25);
  for (const a of pts) for (const c of pts) if (a !== c) assert.ok(Math.hypot(a.x - c.x, a.y - c.y) >= 40);
});

test('the same seed repeats and another differs', () => {
  const b = C.analyse(noisy(200, 200), 200, 200, 8);
  const run = (seed) => C.placePoints(b, settings({ seed }));
  assert.deepEqual(run(5), run(5));
  assert.notDeepEqual(run(5), run(6));
});

test('swapped min and max radius behave as a range', () => {
  const b = C.analyse(noisy(200, 200), 200, 200, 8);
  assert.deepEqual(
    C.placePoints(b, settings({ minRadius: 30, maxRadius: 5 })),
    C.placePoints(b, settings({ minRadius: 5, maxRadius: 30 })));
});

test('connect joins only pairs closer than the limit', () => {
  const p = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 100, y: 0 }];
  assert.deepEqual(C.connect(p, 50), [[0, 1]]);
  assert.deepEqual(C.connect(p, 0), []);
});

test('chain has the requested count, is centred, and scales by the ratio', () => {
  const o = settings({ chainCount: 5, chainAngle: 90, chainRadius: 100, chainRatio: 0.5 });
  const c = C.chain(1000, 800, o);
  assert.deepEqual(c.map((k) => k.r), [25, 50, 100, 50, 25]);
  assert.deepEqual([c[2].x, c[2].y], [500, 400]);
  assert.ok(c.every((k) => Math.abs(k.y - 400) < 1e-9));
  assert.equal(C.chain(1000, 800, { ...o, chainCount: 6 }).length, 6);
});

test('intersections lie on both circles; separate circles have none', () => {
  const a = { x: 0, y: 0, r: 5 }, b = { x: 6, y: 0, r: 5 };
  const pts = C.intersections(a, b);
  assert.equal(pts.length, 2);
  for (const p of pts) for (const k of [a, b]) assert.ok(Math.abs(Math.hypot(p.x - k.x, p.y - k.y) - 5) < 1e-9);
  assert.deepEqual(C.intersections(a, { x: 50, y: 0, r: 5 }), []);
  assert.deepEqual(C.intersections(a, a), []);
});

test('randomize stays in range and keeps chain, text, artboard', () => {
  const before = settings({ cornerTL: 'Mine', chainCount: 3, artboard: 'square' });
  for (let i = 1; i < 40; i++) {
    const after = C.randomize(before, C.rng(i));
    for (const s of C.SECTIONS) for (const c of s.controls) {
      if (c.type === 'range') assert.ok(after[c.key] >= c.min && after[c.key] <= c.max, c.key);
      if (s.id === 'chain' || s.id === 'text' || s.id === 'artboard' || s.id === 'pixelate') assert.equal(after[c.key], before[c.key], c.key);
    }
  }
  assert.notDeepEqual(C.randomize(before, C.rng(1)), before);
});

test('typed slider values are clamped, snapped to the step, or rejected', () => {
  const c = { min: 0.4, max: 1.3, step: 0.01 }, whole = { min: 5, max: 300, step: 1 };
  assert.equal(C.parseValue(c, ' 0.75 '), 0.75);
  assert.equal(C.parseValue(c, '0,75'), 0.75);
  assert.equal(C.parseValue(c, '9'), 1.3);
  assert.equal(C.parseValue(c, '-2'), 0.4);
  assert.equal(C.parseValue(c, '0.756'), 0.76);
  assert.equal(C.parseValue(whole, '80.4'), 80);
  assert.equal(C.parseValue({ min: 0.25, max: 6, step: 0.25 }, '1.3'), 1.25);
  for (const bad of ['', '  ', 'abc', '12px', '1.2.3', 'Infinity']) assert.equal(C.parseValue(whole, bad), null, bad);
});

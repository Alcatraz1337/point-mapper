const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const C = require('../src/core.js');
const R = require('../src/render.js');
const settings = (o) => ({ ...C.defaults(), ...o });
const point = (x, y, o) => ({ x, y, r: 8, score: 1, hex: '#336699', light: 0.4, rank: 1, ...o });

test('history undoes, redoes and drops redo after a new change', () => {
  const h = C.createHistory();
  h.record('a', 'x', 0); h.record('b', 'y', 10);
  assert.equal(h.undo('c'), 'b'); assert.equal(h.undo('b'), 'a'); assert.equal(h.undo('a'), null);
  assert.equal(h.redo('a'), 'b'); assert.equal(h.redo('b'), 'c'); assert.equal(h.redo('c'), null);
  h.undo('c'); h.record('b', 'z', 99); assert.equal(h.canRedo(), false);
});

test('one slider drag is one undo step, but separate drags are separate', () => {
  const h = C.createHistory();
  h.record(1, 'size', 0); h.record(2, 'size', 300); h.record(3, 'size', 900);
  h.record(4, 'size', 5000);
  assert.equal(h.undo(5), 4); assert.equal(h.undo(4), 1); assert.equal(h.canUndo(), false);
  h.record(1, 'size', 5100); assert.equal(h.undo(9), 1);
});

test('history has a limit and can be rewritten', () => {
  const h = C.createHistory(3); for (let i = 0; i < 9; i++) h.record(i, `t${i}`, 0);
  h.map((v) => v * 10);
  assert.deepEqual([h.undo(9), h.undo(8), h.undo(7), h.undo(6)], [80, 70, 60, null]);
});

test('a look from disk is repaired, never trusted', () => {
  const d = C.defaults();
  assert.deepEqual(C.clean({ ...d, maxPoints: 99999, stroke: 'x', shape: 'blob', chainOn: 'yes', customInk: 'red', cornerTL: 5, evil: 1 }), { ...d, maxPoints: 300 });
  const mine = settings({ maxPoints: 12, shape: 'square', customInk: '#ABCDEF', cornerTL: 'Hi', chainOn: false });
  assert.deepEqual(C.clean(mine), mine);
  for (const bad of [null, 3, 'x', [], undefined]) assert.deepEqual(C.clean(bad), d);
  assert.equal(C.clean({ cornerTL: 'x'.repeat(500) }).cornerTL.length, 80);
});

test('locks decide what randomize touches', () => {
  const s = settings({}), all = C.SECTIONS.map((x) => x.id), changed = (locked) => {
    const ids = new Set();
    for (let i = 1; i < 30; i++) { const o = C.randomize(s, C.rng(i), locked); C.SECTIONS.forEach((x) => x.controls.forEach((c) => { if (o[c.key] !== s[c.key]) ids.add(x.id); })); }
    return ids;
  };
  assert.equal(changed(new Set(all)).size, 0);
  assert.ok(!changed(new Set(['detection'])).has('detection'));
  const free = changed(new Set());
  assert.ok(free.has('chain') && free.has('artboard'));
  assert.ok(!free.has('text') && !free.has('export'));
});

const box = (i) => { const w = C.textWidth(i.text, i.size), x = i.anchor === 'start' ? i.x : i.anchor === 'end' ? i.x - w : i.x - w / 2; return [x, i.y - i.size * 0.75, x + w, i.y + i.size * 0.2]; };
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

test('tidy labels never overlap each other, other text, or the edge', () => {
  const r = C.rng(4), pts = Array.from({ length: 250 }, (_, i) => point(r() * 1000, r() * 1000, { rank: i + 1 }));
  const scene = C.buildScene(1000, 1000, settings({ labelKind: 'colour', labelTidy: true }), pts, [{ x: 300, y: 300 }]);
  const mine = scene.find((g) => g.name === 'Point labels').items.map(box);
  const rest = scene.filter((g) => g.name !== 'Point labels').flatMap((g) => g.items.filter((i) => i.t === 'text')).map(box);
  assert.ok(mine.length > 30 && mine.length < 250, String(mine.length));
  mine.forEach((a, i) => { assert.ok(a[0] >= 0 && a[1] >= 0 && a[2] <= 1000 && a[3] <= 1000); [...mine.slice(i + 1), ...rest].forEach((b) => assert.ok(!hit(a, b))); });
  assert.equal(C.buildScene(1000, 1000, settings({ labelTidy: false }), pts, []).find((g) => g.name === 'Point labels').items.length, 250);
});

test('a lone tidy label stays in its usual place', () => {
  const at = (labelTidy) => C.buildScene(1000, 1000, settings({ labelTidy, chainOn: false }), [point(300, 420)], []).find((g) => g.name === 'Point labels').items;
  assert.deepEqual(at(true), at(false));
});

test('animation starts and ends empty, and holds the finished drawing between', () => {
  const pts = [point(100, 100), point(300, 200), point(200, 400)], scene = C.buildScene(800, 800, settings({}), pts, []);
  const count = (s) => s.reduce((n, g) => n + g.items.length, 0);
  assert.equal(count(C.animate(scene, 0)), 0);
  assert.equal(count(C.animate(scene, 1)), 0);
  assert.deepEqual(C.animate(scene, 0.75), scene);
  const mid = C.animate(scene, 0.4); assert.ok(count(mid) > 0);
  for (let t = 0; t <= 1; t += 0.01) for (const g of C.animate(scene, t)) for (const i of g.items) {
    assert.ok(i.opacity >= 0 && i.opacity <= 1);
    if (i.r !== undefined) assert.ok(i.r >= 0);
    if (i.segs) assert.ok(i.segs.length && i.segs.flat().every(Number.isFinite));
  }
});

test('print sizes fit the page at 300 DPI, in either orientation', () => {
  assert.deepEqual(C.exportSize('1', 1200, 1600), { w: 1200, h: 1600, dpi: 0 });
  assert.deepEqual(C.exportSize('4', 1400, 2000), { w: 5600, h: 8000, dpi: 0 });
  assert.deepEqual(C.exportSize('a4', 1200, 1600), { w: 2480, h: 3307, dpi: 300 });
  assert.deepEqual(C.exportSize('a4', 1920, 1080), { w: 3508, h: 1973, dpi: 300 });
  for (const c of C.SECTIONS.find((s) => s.id === 'export').controls.find((x) => x.key === 'pngSize').options) for (const a of Object.values(C.ARTBOARDS)) {
    const o = C.exportSize(c[0], a.w, a.h); assert.ok(Math.max(o.w, o.h) <= 16384 && o.w * o.h < 6e7);
  }
});

test('DPI is written as a valid PNG chunk before the pixels', () => {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10], chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), Buffer.from(d)]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(zlib.crc32(b), 4 + b.length); return o; };
  const png = Buffer.concat([Buffer.from(sig), chunk('IHDR', new Array(13).fill(1)), chunk('IDAT', [1, 2]), chunk('IEND', [])]);
  const out = Buffer.from(C.withDpi(new Uint8Array(png), 300));
  assert.equal(out.length, png.length + 21);
  assert.deepEqual(out.subarray(33, 54), chunk('pHYs', [0, 0, 0x2e, 0x23, 0, 0, 0x2e, 0x23, 1]));
  assert.deepEqual(Buffer.concat([out.subarray(0, 33), out.subarray(54)]), png);
});

test('overlay-only SVG has no picture', () => {
  const svg = R.toSVG(C.buildScene(400, 400, settings({}), [], []), 400, 400, null);
  assert.ok(!svg.includes('<image') && !svg.includes('"Picture"') && svg.includes('Crosshair'));
});

test('enlarged grain and mosaic match the normal size', () => {
  const g1 = new Uint8ClampedArray(6 * 4 * 4).fill(128), g2 = new Uint8ClampedArray(12 * 8 * 4).fill(128);
  R.grain(g1, 0.5); R.grain(g2, 0.5, 12, 8, 2);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) assert.equal(g2[(y * 12 + x) * 4], g1[((y >> 1) * 6 + (x >> 1)) * 4]);
  const d = new Uint8ClampedArray(31 * 31 * 4); for (let i = 0; i < d.length; i++) d[i] = (i * 37) % 256;
  const before = d.slice(); R.mosaic(d, 31, 31, [{ x: 15.5, y: 15.5 }], 2.58, 12.9);
  assert.equal(d[0], before[0]); assert.notDeepEqual(d, before);
});

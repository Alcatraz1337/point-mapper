const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const R = require('../src/render.js');
const E = require('../src/effects.js');
const set = (o) => ({ ...C.defaults(), ...o });
/** Black with a white square at 80–120. */
const square = (w = 200, h = 200) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const x = i % w, y = (i / w) | 0, v = x >= 80 && x < 120 && y >= 80 && y < 120 ? 255 : 0; d.set([v, v, v, 255], i * 4); } return d; };
const run = (o, d = square(), w = 200, h = 200) => { const out = d.slice(); E.apply(out, w, h, set(o), C.colours(set(o)), C.rng); return out; };
const at = (d, x, y, w = 200) => d[(y * w + x) * 4];

test('effects are off by default, and each control turns them on', () => {
  assert.equal(E.active(set({})), false);
  assert.deepEqual(run({}), square());
  for (const o of [{ grade: 'mono' }, { contrast: 0.1 }, { motionStyle: 'drag' }, { lightTrails: 0.1 }, { filmGlow: 0.1 }, { pixelSort: 0.1 }, { slices: 0.1 }, { colourSplit: 1 }, { halftone: 4 }]) assert.equal(E.active(set(o)), true);
});

test('drag blur trails one way only, in the direction asked', () => {
  const o = { motionStyle: 'drag', motionLength: 60, keepSharp: 0 }, right = run({ ...o, motionAngle: 0 }), up = run({ ...o, motionAngle: 90 });
  assert.ok(at(right, 135, 100) > 25 && at(right, 65, 100) < 5);
  assert.ok(at(up, 100, 65) > 25 && at(up, 100, 135) < 5);
  assert.ok(at(right, 135, 100) > at(right, 160, 100));
});

test('keep sharp protects the centre and leaves the rest blurred', () => {
  const o = { motionStyle: 'drag', motionLength: 80, motionAngle: 0, centreX: 40, centreY: 50, sharpArea: 40 };
  assert.equal(at(run({ ...o, keepSharp: 1 }), 81, 100), 255);
  assert.ok(at(run({ ...o, keepSharp: 0 }), 81, 100) < 200);
  assert.ok(at(run({ ...o, keepSharp: 1 }), 140, 100) > 10);
});

test('zoom blur spreads away from the centre', () => {
  const d = run({ motionStyle: 'zoom', motionLength: 120, keepSharp: 0, centreX: 0, centreY: 50 });
  assert.ok(at(d, 128, 100) > 25 && at(d, 72, 100) < 25);
});

test('every effect is repeatable, stays opaque and survives odd and tiny sizes', () => {
  const all = { grade: 'cold', contrast: 0.5, motionStyle: 'flow', lightTrails: 0.5, filmGlow: 0.5, pixelSort: 0.5, slices: 0.5, colourSplit: 60, halftone: 7 };
  for (const [w, h] of [[200, 200], [31, 17], [2, 2], [1, 1]]) {
    const src = new Uint8ClampedArray(w * h * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 53) % 256)), a = run(all, src, w, h);
    assert.deepEqual(a, run(all, src, w, h));
    for (let i = 3; i < a.length; i += 4) assert.equal(a[i], 255);
  }
});

test('film glow is red-orange and lands on the dark side of a highlight', () => {
  const d = run({ filmGlow: 1 }), i = (100 * 200 + 124) * 4;
  assert.ok(d[i] > 40 && d[i] > d[i + 1] * 1.5 && d[i + 1] > d[i + 2]);
});

test('pixel sorting and slicing only move pixels', () => {
  const src = new Uint8ClampedArray(60 * 60 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 31) % 256)), sum = (d) => d.reduce((a, b) => a + b, 0);
  for (const o of [{ pixelSort: 0.8 }, { slices: 1 }]) { const d = run(o, src, 60, 60); assert.notDeepEqual(d, src); assert.equal(sum(d), sum(src)); }
});

test('edge lines start on the edges and go the way each style says', () => {
  const field = C.edgeField(square(), 200, 200), lines = (o) => C.edgeLines(field, 200, 200, set({ edgeCount: 1500, edgeLength: 40, centreY: 50, ...o }));
  const near = (x, y) => Math.max(Math.abs(x - 100), Math.abs(y - 100));
  for (const edgeStyle of ['speed', 'burst', 'spikes', 'contour']) {
    const [a, b, c] = lines({ edgeStyle, edgeAngle: 0 });
    assert.ok(a.length > 10 && b.length && c.length, edgeStyle);
    assert.ok([a, b, c].flat(2).every(Number.isFinite));
    if (edgeStyle !== 'contour') for (const [x, y] of a) assert.ok(Math.abs(near(x, y) - 20) <= 9, `${edgeStyle} ${x},${y}`);
    if (edgeStyle === 'speed') for (const s of a) assert.ok(s[2] > s[0] && Math.abs(s[3] - s[1]) < 1e-9);
    if (edgeStyle === 'burst' || edgeStyle === 'spikes') for (const s of a) assert.ok(near(s[2], s[3]) >= near(s[0], s[1]) - 1e-9);
  }
  assert.ok(lines({ edgeStyle: 'speed', edgeCount: 10 })[0].length === 10);
  assert.deepEqual(C.edgeLines(C.edgeField(new Uint8ClampedArray(200 * 200 * 4).fill(90), 200, 200), 200, 200, set({ edgeStyle: 'speed' })), [[], [], []]);
});

const everything = { edgeStyle: 'speed', hazard: 'both', brackets: 4, rulersOn: true, barcodeOn: true, headline: 'A & B' };
const scene = (o, w = 1200, h = 1600) => { const f = C.edgeField(square(), 200, 200); return C.buildScene(w, h, set({ ...everything, ...o }), [{ x: 300, y: 300, r: 10, score: 1, hex: '#336699', light: 0.4, rank: 1 }], [], f); };

test('industrial graphics are named groups that stay on the artboard', () => {
  for (const a of Object.values(C.ARTBOARDS)) for (const hazardSize of [6, 26, 200]) {
    const g = scene({ hazardSize }, a.w, a.h), names = g.map((x) => x.name);
    for (const n of ['Edge lines', 'Warning stripes', 'Rulers', 'Target brackets', 'Barcode', 'Headline']) assert.ok(names.includes(n), n);
    for (const i of g.flatMap((x) => x.items)) if (i.t === 'poly') for (const [x, y] of i.polys.flat()) assert.ok(x >= 0 && x <= a.w && y >= 0 && y <= a.h, `${x},${y}`);
  }
  assert.ok(!C.buildScene(400, 400, set({}), [], []).some((g) => ['Edge lines', 'Warning stripes', 'Headline'].includes(g.name)));
});

test('new graphics animate and export', () => {
  const s = scene({});
  for (let t = 0; t <= 1; t += 0.05) C.animate(s, t);
  const svg = R.toSVG(s, 1200, 1600, null);
  assert.ok(svg.includes('font-weight="bold"') && svg.includes('A &amp; B') && /id="Warning stripes">\n<path d="M/.test(svg) && !/NaN|undefined/.test(svg));
  assert.ok((svg.match(/<(path|circle|rect|text)/g) || []).length < 2000);
});

test('ready-made looks are valid and keep your artboard and words', () => {
  const mine = set({ artboard: 'story', cornerTL: 'Me', headline: 'GO', pngSize: 'a4', maxPoints: 200 });
  for (const name of Object.keys(C.LOOKS)) {
    const s = C.useLook(name, mine);
    assert.deepEqual(C.clean(s), s, name);
    assert.deepEqual([s.artboard, s.cornerTL, s.headline, s.pngSize], ['story', 'Me', 'GO', 'a4']);
    for (const k of Object.keys(C.LOOKS[name])) assert.ok(k in C.defaults(), k);
  }
});

test('randomize never switches the new effects on by itself', () => {
  for (let i = 1; i < 40; i++) { const s = C.randomize(set({}), C.rng(i)); assert.ok(!E.active(s) && s.edgeStyle === 'none' && s.hazard === 'none'); }
});

test('the headline sits clear of the barcode', () => {
  const g = scene({}), y = g.find((x) => x.name === 'Headline').items[0].y, bars = g.find((x) => x.name === 'Barcode').items[0].polys.flat().map((q) => q[1]);
  assert.ok(y < Math.min(...bars));
});

const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const R = require('../src/render.js');

const PIC = 'data:image/png;base64,AAAA';
const pts = (n) => Array.from({ length: n }, (_, i) => ({ x: (i % 20) * 50, y: Math.floor(i / 20) * 50, r: 9, score: 1, hex: '#336699', light: 0.4, rank: i + 1 }));

test('SVG escapes corner text and drops characters XML forbids', () => {
  const s = { ...C.defaults(), cornerTL: `A & B <c> "d"\u0001` };
  const svg = R.toSVG(C.buildScene(800, 600, s, [], []), 800, 600, PIC);
  assert.ok(svg.includes('A &amp; B &lt;c&gt; &quot;d&quot;<'));
});

test('SVG has named groups with the picture first', () => {
  const s = C.defaults();
  const svg = R.toSVG(C.buildScene(800, 600, s, pts(3), [{ x: 90, y: 90 }]), 800, 600, PIC);
  const ids = [...svg.matchAll(/<g id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['Picture', 'Pixel zones', 'Crosshair', 'Chain', 'Connections', 'Points', 'Point labels', 'Frame text']);
  assert.ok(!/NaN|undefined/.test(svg));
});

test('the busiest settings stay under PhotoCraft\'s 2,000-element limit', () => {
  for (const connectStyle of ['reach', 'triangles', 'constellation', 'tree', 'nearest']) {
  const s = { ...C.defaults(), connectDistance: 400, chainCount: 20, connectStyle, pointColour: 'picture' };
  const svg = R.toSVG(C.buildScene(1400, 2000, s, pts(300), pts(50)), 1400, 2000, PIC);
  assert.ok((svg.match(/<(circle|rect|path|text|image|g) /g) || []).length < 2000, connectStyle);
  }
});

test('switched-off parts disappear', () => {
  const s = { ...C.defaults(), crosshairOn: false, chainOn: false, connectDistance: 0, cornerTL: '', cornerTR: '', cornerBL: '', cornerBR: '' };
  assert.deepEqual(C.buildScene(800, 600, s, [], []).map((g) => g.name), []);
});

test('mosaic averages blocks inside the zone only', () => {
  const w = 8, h = 8, d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { d[i * 4] = i % 2 ? 200 : 0; d[i * 4 + 3] = 255; }
  R.mosaic(d, w, h, [{ x: 0, y: 0 }], 4, 4);
  assert.equal(d[0], 100);
  assert.equal(d[(3 * w + 3) * 4], 100);
  assert.equal(d[4 * 4], 0);
  assert.equal(d[5 * 4], 200);
});

test('grain is repeatable and zero amount changes nothing', () => {
  const make = (a) => { const d = new Uint8ClampedArray(400).fill(128); R.grain(d, a); return d; };
  assert.deepEqual(make(0.5), make(0.5));
  assert.notDeepEqual(make(0.5), make(0));
  assert.ok(make(0).every((v) => v === 128));
  assert.equal(make(0.5)[3], 128);
});

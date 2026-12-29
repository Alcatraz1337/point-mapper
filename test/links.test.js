const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');

const orient = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const key = ([a, b]) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const len = (p, [a, b]) => Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y);
function crossings(p, e) {
  let n = 0;
  for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) {
    const [a, b] = e[i].map((k) => p[k]), [c, d] = e[j].map((k) => p[k]);
    if (orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0) n++;
  }
  return n;
}
function parts(n, e) {
  const g = Array.from({ length: n }, (_, i) => i), find = (i) => (g[i] === i ? i : (g[i] = find(g[i])));
  e.forEach(([a, b]) => { g[find(a)] = find(b); });
  return new Set(g.map((_, i) => find(i))).size;
}
const grid = (cols, rows, step) => Array.from({ length: cols * rows }, (_, i) => ({ x: (i % cols) * step + step / 2, y: Math.floor(i / cols) * step + step / 2 }));
const scatter = (n, seed) => {
  const r = C.rng(seed), seen = new Map();
  while (seen.size < n) { const p = { x: Math.floor(r() * 2400) / 2, y: Math.floor(r() * 3200) / 2 }; seen.set(`${p.x},${p.y}`, p); }
  return [...seen.values()];
};
const clouds = { grid: grid(12, 10, 16), scatter: scatter(150, 3), snapped: scatter(120, 9).map((p) => ({ x: p.x - (p.x % 40), y: p.y - (p.y % 40) })).filter((p, i, a) => a.findIndex((q) => q.x === p.x && q.y === p.y) === i) };

/** Points strictly on the outer boundary or along it, counted from the definition: an edge is outer if no point lies on one side. */
function outerEdges(p) {
  let n = 0;
  for (let i = 0; i < p.length; i++) for (let j = 0; j < p.length; j++) if (i !== j) {
    let ok = true;
    for (let k = 0; k < p.length && ok; k++) if (k !== i && k !== j) {
      const o = orient(p[i], p[j], p[k]);
      if (o < 0 || (o === 0 && (p[k].x - p[i].x) * (p[k].x - p[j].x) + (p[k].y - p[i].y) * (p[k].y - p[j].y) < 0)) ok = false;
    }
    if (ok) n++;
  }
  return n;
}

for (const [name, p] of Object.entries(clouds)) {
  test(`triangles on ${name}: complete mesh, no crossings, no repeats`, () => {
    const e = C.links(p, 'triangles');
    assert.equal(e.length, 3 * p.length - 3 - outerEdges(p));
    assert.equal(new Set(e.map(key)).size, e.length);
    assert.equal(crossings(p, e), 0);
    assert.equal(parts(p.length, e), 1);
  });

  test(`triangles on ${name}: every line has an empty circle through its ends`, () => {
    for (const [a, b] of C.links(p, 'triangles')) {
      // Centre = midpoint + t * normal; each other point limits t from one side.
      const A = p[a], B = p[b], mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, nx = -(B.y - A.y), ny = B.x - A.x, r2 = ((A.x - B.x) ** 2 + (A.y - B.y) ** 2) / 4;
      let lo = -Infinity, hi = Infinity;
      p.forEach((q, i) => {
        if (i === a || i === b) return;
        const dx = q.x - mx, dy = q.y - my, s = dx * nx + dy * ny, d = dx * dx + dy * dy - r2;
        if (s > 0) hi = Math.min(hi, d / (2 * s)); else if (s < 0) lo = Math.max(lo, d / (2 * s)); else assert.ok(d >= 0);
      });
      assert.ok(lo <= hi + 1e-9, `${a}-${b}`);
    }
  });

  test(`tree on ${name}: joins everything with the least line`, () => {
    const e = C.links(p, 'tree');
    assert.equal(e.length, p.length - 1);
    assert.equal(parts(p.length, e), 1);
    const all = []; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) all.push([i, j]);
    all.sort((x, y) => len(p, x) - len(p, y));
    const kept = []; const g = p.map((_, i) => i), find = (i) => (g[i] === i ? i : (g[i] = find(g[i])));
    for (const [a, b] of all) if (find(a) !== find(b)) { g[find(a)] = find(b); kept.push([a, b]); }
    const sum = (list) => list.reduce((s, x) => s + len(p, x), 0);
    assert.ok(Math.abs(sum(e) - sum(kept)) < 1e-6);
  });

  test(`constellation on ${name}: no point inside or on a line's own circle`, () => {
    const e = C.links(p, 'constellation');
    assert.equal(crossings(p, e), 0);
    const got = new Set(e.map(key));
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const clear = p.every((q, k) => k === i || k === j || (q.x - p[i].x) * (q.x - p[j].x) + (q.y - p[i].y) * (q.y - p[j].y) > 0);
      assert.equal(got.has(`${i}-${j}`), clear);
    }
  });

  test(`nearest on ${name}: every point keeps its two closest`, () => {
    const e = C.links(p, 'nearest'), at = p.map(() => []);
    assert.equal(new Set(e.map(key)).size, e.length);
    e.forEach(([a, b]) => { at[a].push(len(p, [a, b])); at[b].push(len(p, [a, b])); });
    p.forEach((q, i) => {
      const best = p.map((_, k) => len(p, [i, k])).filter((_, k) => k !== i).sort((x, y) => x - y).slice(0, 2);
      assert.deepEqual(at[i].sort((x, y) => x - y).slice(0, 2), best);
    });
  });
}

test('few, or lined-up, points work in every style', () => {
  const row = [30, 10, 20, 40].map((x) => ({ x, y: x }));
  for (const style of ['triangles', 'constellation', 'tree']) {
    assert.deepEqual(C.links([], style), []);
    assert.deepEqual(C.links([{ x: 1, y: 1 }], style), []);
    assert.deepEqual(C.links([{ x: 1, y: 1 }, { x: 5, y: 1 }], style).map(key), ['0-1']);
    assert.deepEqual(C.links(row, style).map(key).sort(), ['0-2', '0-3', '1-2'], style);
  }
  assert.deepEqual(C.links([{ x: 1, y: 1 }], 'nearest'), []);
  assert.deepEqual(C.links([{ x: 1, y: 1 }, { x: 5, y: 1 }], 'nearest').map(key), ['0-1']);
});

test('reach keeps its old behaviour and none draws nothing', () => {
  const p = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 100, y: 0 }];
  assert.deepEqual(C.links(p, 'reach', 50), [[0, 1]]);
  assert.deepEqual(C.links(p, 'none', 50), []);
});

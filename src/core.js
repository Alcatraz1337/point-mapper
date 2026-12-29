// Pure logic: picture analysis, point placement and the scene that preview and exports share.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(globalThis, function () {
  const PALETTES = {
    bone: { name: 'Bone on black', bg: '#0b0c0d', ink: '#e4e2dc' },
    ink: { name: 'Ink on paper', bg: '#efede6', ink: '#17181a' },
    signal: { name: 'Signal orange', bg: '#14110f', ink: '#ff7a3d' },
    cobalt: { name: 'Cobalt on white', bg: '#f4f6fa', ink: '#1d3fd1' },
    phosphor: { name: 'Phosphor green', bg: '#07100b', ink: '#5fe39a' },
  };

  const ARTBOARDS = {
    portrait: { name: 'Portrait 3:4 (1200 × 1600)', w: 1200, h: 1600 },
    square: { name: 'Square (1080 × 1080)', w: 1080, h: 1080 },
    landscape: { name: 'Landscape 16:9 (1920 × 1080)', w: 1920, h: 1080 },
    story: { name: 'Story 9:16 (1080 × 1920)', w: 1080, h: 1920 },
    poster: { name: 'Poster (1400 × 2000)', w: 1400, h: 2000 },
  };

  // `rnd` narrows what Randomize All may pick.
  const range = (key, label, min, max, step, def, rnd) => ({ type: 'range', key, label, min, max, step, def, rnd: rnd || [min, max] });
  const choice = (key, label, options, def) => ({ type: 'choice', key, label, options, def });
  const toggle = (key, label, def) => ({ type: 'toggle', key, label, def });
  const text = (key, label, def) => ({ type: 'text', key, label, def });
  const names = (o) => Object.entries(o).map(([k, v]) => [k, v.name]);

  const SECTIONS = [
    { id: 'image', title: 'Picture', controls: [range('imageOpacity', 'Opacity', 0, 1, 0.01, 0.85, [0.5, 1])] },
    { id: 'artboard', title: 'Artboard', keep: true, controls: [choice('artboard', 'Size', names(ARTBOARDS), 'portrait')] },
    { id: 'palette', title: 'Palette', controls: [choice('palette', 'Colours', names(PALETTES), 'bone')] },
    { id: 'detection', title: 'Detection', controls: [
      choice('mode', 'Look for', [['combined', 'Contrast and light'], ['contrast', 'Contrast'], ['bright', 'Bright areas'], ['dark', 'Dark areas']], 'combined'),
      range('blockSize', 'Block size', 6, 64, 1, 16, [8, 40]),
      range('threshold', 'Threshold', 0, 100, 1, 30, [10, 60]),
      range('maxPoints', 'Most points', 5, 300, 1, 80, [30, 180]),
      range('minDistance', 'Spacing', 0, 200, 1, 40, [15, 90]),
    ] },
    { id: 'shapes', title: 'Points', controls: [
      choice('shape', 'Shape', [['circle', 'Circle'], ['square', 'Square']], 'circle'),
      range('minRadius', 'Smallest', 1, 60, 1, 4, [2, 12]),
      range('maxRadius', 'Largest', 2, 150, 1, 24, [14, 80]),
      range('stroke', 'Outline', 0.25, 6, 0.25, 1, [0.5, 2.5]),
      range('seed', 'Size seed', 1, 999, 1, 42),
      range('labelSize', 'Label size', 5, 32, 1, 10, [8, 14]),
      range('overlayOpacity', 'Overlay opacity', 0, 1, 0.01, 1, [0.7, 1]),
    ] },
    { id: 'connections', title: 'Connections', controls: [
      range('connectDistance', 'Reach', 0, 400, 1, 150, [60, 260]),
      range('lineWeight', 'Line weight', 0.2, 5, 0.1, 0.8, [0.4, 2]),
    ] },
    { id: 'chain', title: 'Circle chain', keep: true, controls: [
      toggle('chainOn', 'Show chain', true),
      range('chainCount', 'Circles', 1, 20, 1, 11),
      range('chainAngle', 'Angle', 0, 180, 1, 45),
      range('chainRadius', 'Centre radius', 20, 500, 1, 250),
      range('chainRatio', 'Size ratio', 0.4, 1.3, 0.01, 0.79),
      toggle('chainMarks', 'Mark crossings', true),
      range('chainMarkSize', 'Mark size', 1, 20, 0.5, 5),
    ] },
    { id: 'crosshair', title: 'Crosshair', controls: [
      toggle('crosshairOn', 'Show crosshair', true),
      range('crosshairFrame', 'Frame size', 10, 100, 1, 60, [30, 90]),
      range('crosshairDash', 'Dash', 1, 40, 1, 8, [3, 18]),
      range('crosshairStroke', 'Line', 0.25, 5, 0.25, 1, [0.5, 2]),
      range('starSize', 'Star size', 0, 200, 1, 40, [0, 110]),
      range('starPoints', 'Star lines', 1, 12, 1, 4, [2, 10]),
    ] },
    { id: 'pixelate', title: 'Pixel zones', keep: true, controls: [
      range('pixelSize', 'Pixel size', 2, 64, 1, 16),
      range('zoneSize', 'Zone size', 20, 400, 1, 100),
      toggle('zoneOutline', 'Outline zones', true),
    ] },
    { id: 'text', title: 'Frame text', keep: true, controls: [
      text('cornerTL', 'Top left', 'Project'),
      text('cornerTR', 'Top right', 'Your name'),
      text('cornerBL', 'Bottom left', 'yourwebsite.com'),
      text('cornerBR', 'Bottom right', 'City, Country'),
      range('frameTextSize', 'Text size', 8, 80, 1, 18),
    ] },
    { id: 'noise', title: 'Noise', controls: [range('noise', 'Amount', 0, 1, 0.01, 0.12, [0, 0.4])] },
  ];

  const defaults = () => Object.fromEntries(SECTIONS.flatMap((s) => s.controls.map((c) => [c.key, c.def])));

  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Mean brightness and its standard deviation (0–255) for each block, edge blocks included. */
  function analyse(rgba, w, h, block) {
    const out = [];
    for (let y0 = 0; y0 < h; y0 += block) for (let x0 = 0; x0 < w; x0 += block) {
      const x1 = Math.min(w, x0 + block), y1 = Math.min(h, y0 + block);
      let sum = 0, sq = 0;
      for (let y = y0; y < y1; y++) for (let x = x0, i = (y * w + x0) * 4; x < x1; x++, i += 4) {
        const v = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
        sum += v; sq += v * v;
      }
      const n = (x1 - x0) * (y1 - y0), mean = sum / n, dev = Math.sqrt(Math.max(0, sq / n - mean * mean));
      // Rounding error on flat blocks would otherwise count as faint contrast.
      out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, brightness: mean < 1e-6 ? 0 : mean, contrast: dev < 0.01 ? 0 : dev });
    }
    return out;
  }

  const SCORE = {
    contrast: (b) => b.contrast,
    bright: (b) => b.brightness,
    dark: (b) => 255 - b.brightness,
    combined: (b) => b.contrast * (1 + Math.abs(b.brightness - 128) / 128),
  };

  /** Strongest blocks first, skipping any too close to a point already placed. */
  function placePoints(blocks, s) {
    const scored = blocks.map((b) => ({ x: b.x, y: b.y, raw: SCORE[s.mode](b) }));
    const top = scored.reduce((m, b) => Math.max(m, b.raw), 0);
    if (top < 1) return [];
    const ranked = scored.filter((b) => b.raw > 0 && b.raw / top >= s.threshold / 100).sort((a, b) => b.raw - a.raw);
    const lo = Math.min(s.minRadius, s.maxRadius), hi = Math.max(s.minRadius, s.maxRadius);
    const rand = rng(s.seed), pts = [];
    for (const b of ranked) {
      if (pts.length >= s.maxPoints) break;
      if (pts.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < s.minDistance)) continue;
      const score = b.raw / top;
      pts.push({ x: b.x, y: b.y, r: (lo + (hi - lo) * score) * (0.6 + 0.8 * rand()), score });
    }
    return pts;
  }

  function connect(pts, maxDistance) {
    const pairs = [];
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++)
      if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < maxDistance) pairs.push([i, j]);
    return pairs;
  }

  /** Circles along a line through the centre; each next centre sits on the previous circle's edge. */
  function chain(w, h, s) {
    const a = (s.chainAngle * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a);
    const circles = [{ x: w / 2, y: h / 2, r: s.chainRadius }];
    const grow = (sign, count, add) => {
      let { x, y, r } = { x: w / 2, y: h / 2, r: s.chainRadius };
      for (let i = 0; i < count; i++) {
        x += sign * dx * r; y += sign * dy * r; r *= s.chainRatio;
        add({ x, y, r });
      }
    };
    grow(1, Math.floor((s.chainCount - 1) / 2), (c) => circles.push(c));
    grow(-1, Math.ceil((s.chainCount - 1) / 2), (c) => circles.unshift(c));
    return circles;
  }

  function intersections(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d === 0 || d > a.r + b.r || d < Math.abs(a.r - b.r)) return [];
    const m = (a.r * a.r - b.r * b.r + d * d) / (2 * d), k = Math.sqrt(Math.max(0, a.r * a.r - m * m));
    const x = a.x + (m * dx) / d, y = a.y + (m * dy) / d;
    return [{ x: x + (k * dy) / d, y: y - (k * dx) / d }, { x: x - (k * dy) / d, y: y + (k * dx) / d }];
  }

  /** Everything drawn above the picture, bottom to top, as named groups; empty groups are left out. */
  function buildScene(w, h, s, points, zones) {
    const ink = PALETTES[s.palette].ink, o = s.overlayOpacity, size = s.labelSize;
    const groups = [];
    const add = (name, items) => { if (items.length) groups.push({ name, items }); };
    const label = (x, y, str, opacity = o, anchor = 'start', px = size) => ({ t: 'text', x, y: y + px * 0.35, text: str, size: px, anchor, fill: ink, opacity });
    const at = (p) => `${Math.round(p.x)},${Math.round(p.y)}`;
    const line = (segs, width, opacity, dash) => ({ t: 'path', segs, stroke: ink, width, opacity, dash });
    const dot = (p, r, opacity) => ({ t: 'circle', x: p.x, y: p.y, r, fill: ink, opacity });

    add('Pixel zones', zones.flatMap((z) => {
      const x0 = Math.max(0, z.x - s.zoneSize), y0 = Math.max(0, z.y - s.zoneSize);
      const box = { t: 'rect', x: x0, y: y0, w: Math.min(w, z.x + s.zoneSize) - x0, h: Math.min(h, z.y + s.zoneSize) - y0, stroke: ink, width: 1, opacity: 0.5 * o };
      return [...(s.zoneOutline ? [box] : []), label(z.x, z.y, at(z), o, 'middle')];
    }));

    if (s.crosshairOn) {
      const cx = w / 2, cy = h / 2, f = (Math.min(w, h) * s.crosshairFrame) / 100, dash = [s.crosshairDash, s.crosshairDash], star = [];
      for (let i = 0; i < s.starPoints; i++) {
        const a = (i / s.starPoints) * Math.PI, x = (Math.cos(a) * s.starSize) / 2, y = (Math.sin(a) * s.starSize) / 2;
        star.push([cx - x, cy - y, cx + x, cy + y]);
      }
      add('Crosshair', [
        line([[0, cy, w, cy], [cx, 0, cx, h]], s.crosshairStroke, o, dash),
        { t: 'rect', x: cx - f / 2, y: cy - f / 2, w: f, h: f, stroke: ink, width: s.crosshairStroke, opacity: o, dash },
        ...(s.starSize > 0 ? [line(star, s.crosshairStroke, o)] : []),
      ]);
    }

    if (s.chainOn) {
      const circles = chain(w, h, s), items = [];
      for (const c of circles) {
        const arm = Math.max(8, c.r * 0.3);
        items.push(
          { t: 'circle', x: c.x, y: c.y, r: c.r, stroke: ink, width: s.stroke, opacity: 0.55 * o },
          line([[c.x - arm, c.y, c.x + arm, c.y], [c.x, c.y - arm, c.x, c.y + arm]], 0.75, 0.35 * o, [5, 5]),
          dot(c, 2.25, 0.7 * o), label(c.x + arm + size * 0.5, c.y, at(c)));
      }
      if (s.chainMarks) circles.slice(1).flatMap((c, i) => intersections(circles[i], c)).forEach((p, i) =>
        items.push(dot(p, s.chainMarkSize, o), label(p.x + s.chainMarkSize + size * 0.5, p.y, `${i + 1} / ${at(p)}`)));
      add('Chain', items);
    }

    // One path: hundreds of separate lines would push PhotoCraft past its 2,000-element limit.
    const pairs = connect(points, s.connectDistance);
    if (pairs.length) add('Connections', [line(pairs.map(([i, j]) => [points[i].x, points[i].y, points[j].x, points[j].y]), s.lineWeight, 0.8 * o)]);

    add('Points', points.flatMap((p) => [
      s.shape === 'square'
        ? { t: 'rect', x: p.x - p.r, y: p.y - p.r, w: 2 * p.r, h: 2 * p.r, stroke: ink, width: s.stroke, opacity: (0.35 + 0.45 * p.score) * o }
        : { t: 'circle', x: p.x, y: p.y, r: p.r, stroke: ink, width: s.stroke, opacity: (0.35 + 0.45 * p.score) * o },
      dot(p, 2.5, (0.7 + 0.3 * p.score) * o),
    ]));
    add('Point labels', points.map((p) => label(p.x + p.r + size * 0.5, p.y, at(p))));

    const m = Math.round(Math.min(w, h) * 0.035), fs = s.frameTextSize;
    add('Frame text', [
      [m, m + fs / 2, s.cornerTL, 'start'], [w - m, m + fs / 2, s.cornerTR, 'end'],
      [m, h - m - fs / 2, s.cornerBL, 'start'], [w - m, h - m - fs / 2, s.cornerBR, 'end'],
    ].filter((c) => c[2].trim()).map(([x, y, str, anchor]) => label(x, y, str, o, anchor, fs)));
    return groups;
  }

  /** Reads a typed slider value: in range and on the slider's step, or null if it isn't a number. */
  function parseValue(c, str) {
    const t = str.trim().replace(',', '.');
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
    const v = Math.min(c.max, Math.max(c.min, +t));
    return +Math.min(c.max, c.min + Math.round((v - c.min) / c.step) * c.step).toFixed(4);
  }

  /** New values for every section not marked `keep`. */
  function randomize(s, rand) {
    const out = { ...s };
    for (const sec of SECTIONS) if (!sec.keep) for (const c of sec.controls) {
      if (c.type === 'range') {
        const [lo, hi] = c.rnd, steps = Math.floor((hi - lo) / c.step + 1e-9);
        out[c.key] = +(lo + Math.floor(rand() * (steps + 1)) * c.step).toFixed(4);
      } else if (c.type === 'choice') out[c.key] = c.options[Math.floor(rand() * c.options.length)][0];
      else if (c.type === 'toggle') out[c.key] = rand() < 0.65;
    }
    return out;
  }

  return { PALETTES, ARTBOARDS, SECTIONS, defaults, rng, analyse, placePoints, connect, chain, intersections, buildScene, parseValue, randomize };
});

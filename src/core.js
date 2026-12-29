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

  // `rnd` narrows what Randomize All may pick; a choice already outside it is left alone.
  // `when` [key, value] greys a control out unless that setting has that value.
  const range = (key, label, min, max, step, def, rnd) => ({ type: 'range', key, label, min, max, step, def, rnd: rnd || [min, max] });
  const choice = (key, label, options, def, rnd) => ({ type: 'choice', key, label, options, def, rnd: rnd || options.map((o) => o[0]) });
  const color = (key, label, def, palette = true) => ({ type: 'color', key, label, def, palette }); // `palette`: editing it starts a custom palette
  const only = (when, c) => ({ ...c, when });
  const toggle = (key, label, def) => ({ type: 'toggle', key, label, def });
  const text = (key, label, def) => ({ type: 'text', key, label, def });
  const names = (o) => Object.entries(o).map(([k, v]) => [k, v.name]);

  // `keep` sections start locked against Randomize All; `fixed` ones are never randomized.
  const SECTIONS = [
    { id: 'image', title: 'Picture', controls: [range('imageOpacity', 'Opacity', 0, 1, 0.01, 0.6, [0.4, 0.9])] },
    { id: 'artboard', title: 'Artboard', keep: true, controls: [choice('artboard', 'Size', names(ARTBOARDS), 'portrait')] },
    { id: 'palette', title: 'Palette', controls: [
      choice('palette', 'Colours', [...names(PALETTES), ['custom', 'Custom']], 'bone', Object.keys(PALETTES)),
      color('customInk', 'Lines and text', PALETTES.bone.ink),
      color('customBg', 'Background', PALETTES.bone.bg),
      choice('pointColour', 'Point colour', [['ink', 'Same as lines'], ['picture', 'From the picture']], 'ink'),
    ] },
    { id: 'motion', title: 'Motion blur', controls: [
      choice('motionStyle', 'Style', [['none', 'None'], ['drag', 'Drag: one direction'], ['flow', 'Flow: along the edges'], ['zoom', 'Zoom: out from the centre']], 'none', ['drag', 'flow', 'zoom']),
      range('motionLength', 'Length', 10, 800, 5, 220, [80, 500]),
      range('motionAngle', 'Direction', 0, 360, 1, 205),
      range('keepSharp', 'Keep sharp', 0, 1, 0.01, 0.6, [0.2, 0.9]),
      range('sharpArea', 'Sharp area', 5, 200, 1, 60, [30, 120]),
      range('centreX', 'Centre across', 0, 100, 1, 50, [30, 70]),
      range('centreY', 'Centre down', 0, 100, 1, 35, [25, 65]),
      range('lightTrails', 'Light trails', 0, 1, 0.01, 0, [0, 0]),
    ] },
    { id: 'edges', title: 'Edge lines', controls: [
      choice('edgeStyle', 'Style', [['none', 'None'], ['speed', 'Speed lines'], ['burst', 'Burst from the centre'], ['spikes', 'Spikes off the edge'], ['contour', 'Contours along the edge']], 'none', ['speed', 'burst', 'spikes', 'contour']),
      range('edgeCount', 'Lines', 10, 1500, 10, 420, [150, 900]),
      range('edgeLength', 'Length', 10, 800, 5, 180, [60, 420]),
      only(['edgeStyle', 'speed'], range('edgeAngle', 'Direction', 0, 360, 1, 205)),
      range('edgeThreshold', 'Edge strength', 2, 95, 1, 30, [15, 55]),
      range('edgeWeight', 'Line weight', 0.2, 8, 0.1, 1.2, [0.5, 3]),
      choice('edgeColour', 'Colour', [['ink', 'Same as lines'], ['accent', 'Accent']], 'ink'),
    ] },
    { id: 'film', title: 'Film colour', keep: true, controls: [
      choice('grade', 'Colour', [['none', 'Original'], ['cold', 'Cold blue'], ['ember', 'Ember'], ['acid', 'Acid green'], ['mono', 'Black and white'], ['duo', 'Palette colours']], 'none', ['cold', 'ember', 'acid', 'mono', 'duo']),
      range('contrast', 'Hard contrast', 0, 1, 0.01, 0, [0, 0.8]),
      range('filmGlow', 'Film glow', 0, 1, 0.01, 0, [0, 0.8]),
    ] },
    { id: 'glitch', title: 'Glitch', keep: true, controls: [
      range('pixelSort', 'Pixel sort', 0, 1, 0.01, 0, [0, 0.7]),
      range('slices', 'Slices', 0, 1, 0.01, 0, [0, 0.6]),
      range('colourSplit', 'Colour split', 0, 60, 1, 0, [0, 24]),
      range('halftone', 'Halftone dots', 0, 30, 1, 0, [0, 12]),
      range('glitchSeed', 'Seed', 1, 999, 1, 7),
    ] },
    { id: 'industrial', title: 'Industrial graphics', keep: true, controls: [
      color('accent', 'Accent', '#ff4f12', false),
      choice('hazard', 'Warning stripes', [['none', 'None'], ['bottom', 'Bottom'], ['top', 'Top'], ['both', 'Top and bottom']], 'none', ['bottom', 'top', 'both']),
      range('hazardSize', 'Stripe height', 6, 200, 1, 26, [14, 60]),
      range('brackets', 'Target brackets', 0, 40, 1, 0, [0, 14]),
      toggle('rulersOn', 'Rulers and corner marks', false),
      toggle('barcodeOn', 'Barcode', false),
      text('headline', 'Headline', ''),
      range('headlineSize', 'Headline size', 20, 600, 5, 190, [90, 320]),
    ] },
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
      choice('labelKind', 'Label', [['position', 'Position'], ['colour', 'Colour code'], ['brightness', 'Brightness'], ['rank', 'Rank'], ['custom', 'Custom'], ['none', 'None']], 'position', ['position', 'colour', 'brightness', 'rank']),
      only(['labelKind', 'custom'], text('customLabel', 'Custom label', '{rank} / {hex}')),
      range('labelSize', 'Label size', 5, 32, 1, 10, [8, 14]),
      toggle('labelTidy', 'Tidy labels', true),
      range('overlayOpacity', 'Overlay opacity', 0, 1, 0.01, 1, [0.7, 1]),
    ] },
    { id: 'connections', title: 'Connections', controls: [
      choice('connectStyle', 'Style', [['reach', 'All within reach'], ['triangles', 'Triangles'], ['constellation', 'Constellation'], ['tree', 'Tree'], ['nearest', 'Nearest two'], ['none', 'None']], 'reach', ['reach', 'triangles', 'constellation', 'tree', 'nearest']),
      only(['connectStyle', 'reach'], range('connectDistance', 'Reach', 0, 400, 1, 150, [60, 260])),
      range('lineWeight', 'Line weight', 0.2, 5, 0.1, 0.8, [0.4, 2]),
    ] },
    { id: 'chain', title: 'Circle chain', keep: true, controls: [
      toggle('chainOn', 'Show chain', true),
      range('chainCount', 'Circles', 1, 20, 1, 11, [3, 15]),
      range('chainAngle', 'Angle', 0, 180, 1, 45),
      range('chainRadius', 'Centre radius', 20, 500, 1, 250, [120, 380]),
      range('chainRatio', 'Size ratio', 0.4, 1.3, 0.01, 0.79, [0.6, 1.1]),
      toggle('chainMarks', 'Mark crossings', true),
      range('chainMarkSize', 'Mark size', 1, 20, 0.5, 5, [2, 9]),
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
      range('pixelSize', 'Pixel size', 2, 64, 1, 16, [6, 40]),
      range('zoneSize', 'Zone size', 20, 400, 1, 100, [40, 200]),
      toggle('zoneOutline', 'Outline zones', true),
    ] },
    { id: 'text', title: 'Frame text', keep: true, fixed: true, controls: [
      text('cornerTL', 'Top left', 'Project'),
      text('cornerTR', 'Top right', 'Your name'),
      text('cornerBL', 'Bottom left', 'yourwebsite.com'),
      text('cornerBR', 'Bottom right', 'City, Country'),
      range('frameTextSize', 'Text size', 8, 80, 1, 18),
    ] },
    { id: 'noise', title: 'Noise', controls: [range('noise', 'Amount', 0, 1, 0.01, 0.12, [0, 0.4])] },
    { id: 'export', title: 'Export', keep: true, fixed: true, controls: [
      toggle('exportPicture', 'Include the picture', true),
      choice('pngSize', 'PNG size', [['1', 'Artboard size'], ['2', '2 × larger'], ['4', '4 × larger'], ['a4', 'A4 print, 300 DPI'], ['a3', 'A3 print, 300 DPI'], ['a2', 'A2 print, 300 DPI']], '1'),
      range('videoSeconds', 'Video seconds', 2, 20, 1, 6),
      choice('videoFormat', 'Video type', [['mp4', 'MP4'], ['webm', 'WebM']], 'mp4'),
    ] },
  ];

  // Ready-made starting points. Anything not listed is at its default.
  const LOOKS = {
    'Cold drag': { imageOpacity: 1, motionStyle: 'flow', motionLength: 260, motionAngle: 205, keepSharp: 0.75, sharpArea: 55, lightTrails: 0.25, grade: 'cold', contrast: 0.35, filmGlow: 0.35, noise: 0.35, edgeStyle: 'speed', edgeCount: 260, edgeLength: 260, edgeWeight: 0.8, edgeThreshold: 35, connectStyle: 'none', labelKind: 'none', maxPoints: 12, chainOn: false, crosshairOn: false, overlayOpacity: 0.8, brackets: 3 },
    'Signal burst': { imageOpacity: 0.9, palette: 'signal', motionStyle: 'zoom', motionLength: 420, keepSharp: 0.8, sharpArea: 70, centreY: 45, grade: 'mono', contrast: 0.7, edgeStyle: 'burst', edgeCount: 900, edgeLength: 420, edgeWeight: 1.6, edgeThreshold: 22, edgeColour: 'accent', connectStyle: 'none', maxPoints: 20, chainOn: false, crosshairOn: false, hazard: 'both', brackets: 6, rulersOn: true, noise: 0.3 },
    'Warning label': { imageOpacity: 1, grade: 'mono', contrast: 0.85, halftone: 8, edgeStyle: 'none', maxPoints: 24, minRadius: 10, maxRadius: 40, shape: 'square', stroke: 2, connectStyle: 'none', labelKind: 'rank', labelSize: 14, chainOn: false, crosshairOn: false, hazard: 'both', hazardSize: 34, brackets: 5, rulersOn: true, barcodeOn: true, noise: 0.15 },
    'Acid breakdown': { imageOpacity: 1, palette: 'phosphor', grade: 'acid', contrast: 0.6, pixelSort: 0.55, slices: 0.45, colourSplit: 10, edgeStyle: 'spikes', edgeCount: 500, edgeLength: 90, edgeWeight: 1.2, connectStyle: 'nearest', maxPoints: 40, chainOn: false, crosshairOn: false, accent: '#d8ff4a', brackets: 6, noise: 0.25 },
    'Heat contour': { imageOpacity: 0.85, motionStyle: 'drag', motionLength: 320, motionAngle: 0, keepSharp: 0.55, sharpArea: 80, lightTrails: 0.4, grade: 'ember', contrast: 0.5, edgeStyle: 'contour', edgeCount: 420, edgeLength: 200, edgeWeight: 1.2, edgeThreshold: 20, connectStyle: 'none', labelKind: 'brightness', maxPoints: 16, chainOn: false, crosshairOn: false, accent: '#ffb566', rulersOn: true, barcodeOn: true, noise: 0.3 },
  };

  /** A ready-made look over the current artboard, frame text, headline and export choices. */
  function useLook(name, s) {
    const keep = SECTIONS.filter((x) => x.fixed || x.id === 'artboard').flatMap((x) => x.controls.map((c) => c.key)).concat('headline');
    return { ...defaults(), ...LOOKS[name], ...Object.fromEntries(keep.map((k) => [k, s[k]])) };
  }

  const colours = (s) => (s.palette === 'custom' ? { bg: s.customBg, ink: s.customInk } : PALETTES[s.palette]);

  const defaults = () => Object.fromEntries(SECTIONS.flatMap((s) => s.controls.map((c) => [c.key, c.def])));

  /** Settings from an untrusted source: known keys only, each valid or back to its default. */
  function clean(raw) {
    const out = defaults(), from = raw && typeof raw === 'object' ? raw : {};
    for (const c of SECTIONS.flatMap((s) => s.controls)) {
      const v = Object.hasOwn(from, c.key) ? from[c.key] : undefined;
      if (c.type === 'range' && Number.isFinite(v)) out[c.key] = Math.min(c.max, Math.max(c.min, v));
      else if (c.type === 'choice' && c.options.some((o) => o[0] === v)) out[c.key] = v;
      else if (c.type === 'toggle' && typeof v === 'boolean') out[c.key] = v;
      else if (c.type === 'text' && typeof v === 'string') out[c.key] = v.slice(0, 80);
      else if (c.type === 'color' && /^#[0-9a-f]{6}$/i.test(v)) out[c.key] = v;
    }
    return out;
  }

  /** Undo and redo. `record` takes the state before a change; quick repeats of one `tag` count as one step. */
  function createHistory(limit = 200) {
    let past = [], future = [], lastTag = null, lastTime = 0;
    const move = (from, to, current) => {
      if (!from.length) return null;
      lastTag = null;
      to.push(current);
      return from.pop();
    };
    return {
      record(state, tag, now) {
        const same = tag === lastTag && now - lastTime < 700;
        lastTag = tag; lastTime = now; future = [];
        if (!same && past.push(state) > limit) past.shift();
      },
      undo: (current) => move(past, future, current),
      redo: (current) => move(future, past, current),
      canUndo: () => past.length > 0,
      canRedo: () => future.length > 0,
      map(fn) { past = past.map(fn); future = future.map(fn); },
    };
  }

  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Mean brightness and its standard deviation (0–255), and mean colour, for each block, edge blocks included. */
  function analyse(rgba, w, h, block) {
    const out = [];
    for (let y0 = 0; y0 < h; y0 += block) for (let x0 = 0; x0 < w; x0 += block) {
      const x1 = Math.min(w, x0 + block), y1 = Math.min(h, y0 + block);
      let sum = 0, sq = 0, r = 0, g = 0, b = 0;
      for (let y = y0; y < y1; y++) for (let x = x0, i = (y * w + x0) * 4; x < x1; x++, i += 4) {
        const v = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
        sum += v; sq += v * v; r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2];
      }
      const n = (x1 - x0) * (y1 - y0), mean = sum / n, dev = Math.sqrt(Math.max(0, sq / n - mean * mean));
      // Rounding error on flat blocks would otherwise count as faint contrast.
      out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, brightness: mean < 1e-6 ? 0 : mean, contrast: dev < 0.01 ? 0 : dev, rgb: [r / n, g / n, b / n] });
    }
    return out;
  }

  const EDGE_CELL = 6;

  /** Brightness slope for each small cell of the picture; `top` is a strong edge, ignoring rare extremes. */
  function edgeField(rgba, w, h) {
    const c = EDGE_CELL, gw = Math.ceil(w / c), gh = Math.ceil(h / c), n = gw * gh;
    const l = new Float32Array(n), gx = new Float32Array(n), gy = new Float32Array(n), mag = new Float32Array(n);
    analyse(rgba, w, h, c).forEach((b, i) => { l[i] = b.brightness; });
    const at = (x, y) => l[Math.min(gh - 1, Math.max(0, y)) * gw + Math.min(gw - 1, Math.max(0, x))];
    for (let y = 0, i = 0; y < gh; y++) for (let x = 0; x < gw; x++, i++) {
      gx[i] = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
      gy[i] = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      mag[i] = Math.hypot(gx[i], gy[i]);
    }
    return { gw, gh, gx, gy, mag, top: Float32Array.from(mag).sort()[Math.floor(n * 0.985)] };
  }

  /** Lines leaving the picture's edges, each cut in three so the overlay can thin them out: [near, middle, far]. */
  function edgeLines(field, w, h, s) {
    const out = [[], [], []];
    if (s.edgeStyle === 'none' || !field || field.top < 8) return out; // Below that, it's a flat picture's noise.
    const { gw, gh, gx, gy, mag, top } = field, rand = rng(s.seed), c = EDGE_CELL, found = [];
    for (let y = 0, i = 0; y < gh; y++) for (let x = 0; x < gw; x++, i++) {
      const m = Math.min(1, mag[i] / top), pick = rand(), vary = rand();
      if (m < s.edgeThreshold / 100) continue;
      // Only the crest of an edge counts, so a soft edge gives one row of lines, not several.
      const ox = Math.round(gx[i] / mag[i]), oy = Math.round(gy[i] / mag[i]);
      const beside = (k) => { const a = x + ox * k, b = y + oy * k; return a < 0 || b < 0 || a >= gw || b >= gh ? 0 : mag[b * gw + a]; };
      if (beside(1) > mag[i] || beside(-1) > mag[i]) continue;
      found.push({ x: Math.min(w, (x + 0.5) * c), y: Math.min(h, (y + 0.5) * c), nx: -gx[i] / mag[i], ny: -gy[i] / mag[i], m, order: pick ** (1 / m), vary });
    }
    found.sort((a, b) => b.order - a.order);
    const a = (s.edgeAngle * Math.PI) / 180, cx = (s.centreX / 100) * w, cy = (s.centreY / 100) * h;
    for (const e of found.slice(0, s.edgeCount)) {
      const long = s.edgeLength * (0.25 + 0.75 * e.vary) * (0.5 + 0.5 * e.m);
      if (s.edgeStyle === 'contour') {
        const steps = Math.max(3, Math.round(long / (c * 1.5)));
        let { x, y } = e, dx = -e.ny, dy = e.nx;
        for (let k = 0; k < steps; k++) {
          const i = Math.min(gh - 1, Math.floor(y / c)) * gw + Math.min(gw - 1, Math.floor(x / c));
          if (mag[i] < top * 0.05) break;
          let tx = -gy[i] / mag[i], ty = gx[i] / mag[i];
          if (tx * dx + ty * dy < 0) { tx = -tx; ty = -ty; }
          dx = dx * 0.5 + tx * 0.5; dy = dy * 0.5 + ty * 0.5;
          const n = Math.hypot(dx, dy) || 1, x2 = x + (dx / n) * c * 1.5, y2 = y + (dy / n) * c * 1.5;
          if (x2 < 0 || y2 < 0 || x2 > w || y2 > h) break;
          out[Math.floor((k / steps) * 3)].push([x, y, x2, y2]);
          x = x2; y = y2;
        }
        continue;
      }
      let dx = Math.cos(a), dy = -Math.sin(a);
      if (s.edgeStyle === 'spikes') { dx = e.nx; dy = e.ny; }
      if (s.edgeStyle === 'burst') { const n = Math.hypot(e.x - cx, e.y - cy) || 1; dx = (e.x - cx) / n; dy = (e.y - cy) / n; }
      [0, 0.3, 0.62].forEach((from, k) => {
        const to = [0.3, 0.62, 1][k];
        out[k].push([e.x + dx * long * from, e.y + dy * long * from, e.x + dx * long * to, e.y + dy * long * to]);
      });
    }
    return out;
  }

  const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  /** The same hue, made light enough (or dark enough) to read against `bg`. */
  function tint(hex, bg) {
    const parse = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    const hsl = (c) => { const v = parse(c), hi = Math.max(...v), lo = Math.min(...v); return { v, hi, lo, l: (hi + lo) / 2 }; };
    const { v, hi, lo, l } = hsl(hex), d = hi - lo;
    const sat = d === 0 ? 0 : Math.min(1, (d / (1 - Math.abs(2 * l - 1))) * 1.3);
    const light = hsl(bg).l < 0.5 ? Math.max(l, 0.7) : Math.min(l, 0.35);
    // Rebuild from each channel's place between the lowest and highest, which is what fixes the hue.
    const c = (1 - Math.abs(2 * light - 1)) * sat;
    return toHex(v.map((x) => Math.min(1, Math.max(0, light - c / 2 + (d === 0 ? 0 : ((x - lo) / d) * c))) * 255));
  }

  const SCORE = {
    contrast: (b) => b.contrast,
    bright: (b) => b.brightness,
    dark: (b) => 255 - b.brightness,
    combined: (b) => b.contrast * (1 + Math.abs(b.brightness - 128) / 128),
  };

  /** Strongest blocks first, skipping any too close to a point already placed. */
  function placePoints(blocks, s) {
    const scored = blocks.map((b) => ({ x: b.x, y: b.y, raw: SCORE[s.mode](b), b }));
    const top = scored.reduce((m, b) => Math.max(m, b.raw), 0);
    if (top < 1) return [];
    const ranked = scored.filter((b) => b.raw > 0 && b.raw / top >= s.threshold / 100).sort((a, b) => b.raw - a.raw);
    const lo = Math.min(s.minRadius, s.maxRadius), hi = Math.max(s.minRadius, s.maxRadius);
    const rand = rng(s.seed), pts = [];
    for (const b of ranked) {
      if (pts.length >= s.maxPoints) break;
      if (pts.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < s.minDistance)) continue;
      const score = b.raw / top;
      pts.push({ x: b.x, y: b.y, r: (lo + (hi - lo) * score) * (0.6 + 0.8 * rand()), score, rank: pts.length + 1, light: b.b.brightness / 255, hex: toHex(b.b.rgb) });
    }
    return pts;
  }

  function connect(pts, maxDistance) {
    const pairs = [];
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++)
      if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < maxDistance) pairs.push([i, j]);
    return pairs;
  }

  const orient = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  /** Positive when `d` is inside the circle through a, b, c (given in positive `orient` order). */
  function inCircle(a, b, c, d) {
    const ax = a.x - d.x, ay = a.y - d.y, bx = b.x - d.x, by = b.y - d.y, cx = c.x - d.x, cy = c.y - d.y;
    return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
  }

  /**
   * Delaunay mesh: sweep left to right building any triangulation, then flip edges until none is
   * illegal. Points are block centres, so coordinates are whole or half pixels and both tests above
   * are exact; grids, with four points on one circle everywhere, are therefore safe.
   */
  function triangles(pts) {
    const order = pts.map((_, i) => i).sort((i, j) => pts[i].x - pts[j].x || pts[i].y - pts[j].y);
    const o = (a, b, c) => orient(pts[a], pts[b], pts[c]);
    const start = order.findIndex((p, i) => i > 1 && o(order[0], order[1], p) !== 0);
    if (start < 0) return order.slice(1).map((p, i) => [order[i], p]);
    const tris = [], line = order.slice(0, start), first = order[start];
    if (o(line[0], line[1], first) < 0) line.reverse();
    for (let i = 1; i < line.length; i++) tris.push([line[i - 1], line[i], first]);
    let hull = [...line, first];
    for (const p of order.slice(start + 1)) {
      const n = hull.length, seen = hull.map((a, i) => o(a, hull[(i + 1) % n], p) < 0);
      const from = seen.findIndex((v, i) => v && !seen[(i + n - 1) % n]);
      let i = from;
      for (; seen[i % n] && i < from + n; i++) tris.push([hull[(i + 1) % n], hull[i % n], p]);
      const next = [p];
      for (let k = i; k <= from + n; k++) next.push(hull[k % n]);
      hull = next;
    }
    const edgeKey = (a, b) => (a < b ? a * pts.length + b : b * pts.length + a);
    for (let flipped = true; flipped;) {
      flipped = false;
      const open = new Map(), stale = new Set();
      for (let t = 0; t < tris.length; t++) for (let e = 0; e < 3; e++) {
        if (stale.has(t)) break;
        const [a, b, c] = [0, 1, 2].map((k) => tris[t][(e + k) % 3]), k = edgeKey(a, b), other = open.get(k);
        if (!other) { open.set(k, { t, c }); continue; }
        if (stale.has(other.t) || inCircle(pts[a], pts[b], pts[c], pts[other.c]) <= 0) continue;
        tris[t] = [other.c, b, c];
        tris[other.t] = [a, other.c, c];
        stale.add(t).add(other.t);
        flipped = true;
      }
    }
    const edges = new Map();
    for (const [a, b, c] of tris) for (const e of [[a, b], [b, c], [c, a]]) edges.set(edgeKey(...e), e);
    return [...edges.values()];
  }

  /** Gabriel graph: a pair joins only if no other point is in or on the circle between them. */
  function constellation(pts) {
    return triangles(pts).filter(([i, j]) => pts.every((q, k) => k === i || k === j
      || (q.x - pts[i].x) * (q.x - pts[j].x) + (q.y - pts[i].y) * (q.y - pts[j].y) > 0));
  }

  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

  /** Minimum spanning tree (Prim). */
  function tree(pts) {
    const best = pts.map(() => ({ d: Infinity, from: -1 })), left = new Set(pts.keys()), pairs = [];
    for (let at = 0; left.delete(at) && left.size;) {
      let next = -1;
      for (const i of left) {
        const d = dist2(pts[at], pts[i]);
        if (d < best[i].d) best[i] = { d, from: at };
        if (next < 0 || best[i].d < best[next].d) next = i;
      }
      pairs.push([best[next].from, next]);
      at = next;
    }
    return pairs;
  }

  function nearest(pts, count) {
    const pairs = new Map();
    pts.forEach((p, i) => pts.map((_, j) => j).filter((j) => j !== i).sort((a, b) => dist2(p, pts[a]) - dist2(p, pts[b])).slice(0, count)
      .forEach((j) => pairs.set(`${Math.min(i, j)}-${Math.max(i, j)}`, [i, j])));
    return [...pairs.values()];
  }

  /** Index pairs to join, for a connection style. */
  function links(pts, style, reach) {
    if (style === 'reach') return connect(pts, reach);
    if (style === 'nearest') return nearest(pts, 2);
    return { triangles, constellation, tree }[style]?.(pts) ?? [];
  }

  const position = (p) => `${Math.round(p.x)},${Math.round(p.y)}`;

  function pointLabel(p, s) {
    const hex = p.hex.toUpperCase(), light = `${Math.round(p.light * 100)}%`, rank = String(p.rank).padStart(3, '0');
    const parts = { x: Math.round(p.x), y: Math.round(p.y), hex, light, rank };
    return { position: position(p), colour: hex, brightness: `L ${light}`, rank, none: '',
      custom: s.customLabel.replace(/\{(\w+)\}/g, (all, k) => (Object.hasOwn(parts, k) ? parts[k] : all)).trim() }[s.labelKind];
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

  // Arial advance widths, as a share of the font size; anything else counts as a wide character.
  const WIDTHS = [[' ,./:;|!\'ijlftI()[]', 0.3], ['0123456789#abcdeghknopqrsuvxyzL?_+-=$"*', 0.57], ['ABCDEFGHJKNOPQRSTUVXYZwm&{}<>', 0.79], ['MW%@', 1.02]];
  const textWidth = (str, size) => size * [...str].reduce((n, ch) => n + (WIDTHS.find((w) => w[0].includes(ch))?.[1] ?? 1), 0);
  function textBox(i) {
    const w = textWidth(i.text, i.size), x = i.x - { start: 0, middle: w / 2, end: w }[i.anchor];
    return [x, i.y - i.size * 0.8, x + w, i.y + i.size * 0.25];
  }
  const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

  /** Strongest point first, puts each label in the clearest of eight spots; drops it if every spot is taken. */
  function tidyLabels(entries, points, taken, w, h, make) {
    const used = [...taken], out = [], circles = points.map((p) => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]);
    for (const [p, str, size] of entries) {
      const gap = size * 0.5, side = p.r + gap, up = p.r + size * 0.75, d = p.r * 0.71 + gap;
      let best = null, cost = Infinity;
      for (const [dx, dy, anchor] of [[side, 0, 'start'], [-side, 0, 'end'], [d, -d, 'start'], [d, d, 'start'], [-d, -d, 'end'], [-d, d, 'end'], [0, -up, 'middle'], [0, up, 'middle']]) {
        const item = make(p.x + dx, p.y + dy, str, anchor), b = textBox(item);
        if (b[0] < 0 || b[1] < 0 || b[2] > w || b[3] > h || used.some((u) => overlaps(u, b))) continue;
        const c = circles.reduce((n, k) => n + overlaps(k, b), 0);
        if (c < cost) { best = [item, b]; cost = c; }
      }
      if (best) { out.push(best[0]); used.push(best[1]); }
    }
    return out;
  }

  /** Warning stripes, brackets, rulers, barcode and headline, as [group name, items]. */
  function industrial(w, h, s, points) {
    const o = s.overlayOpacity, { ink } = colours(s), hot = s.accent, unit = Math.min(w, h), m = Math.round(unit * 0.035), out = [];
    if (s.hazard !== 'none') {
      const t = s.hazardSize, polys = [];
      for (const y of [...(s.hazard !== 'bottom' ? [0] : []), ...(s.hazard !== 'top' ? [h - t] : [])]) for (let x = -t; x < w; x += t * 2) {
        // Slanted bar, trimmed to the artboard: at the sides its slope is cut off square.
        const left = Math.max(0, x), right = Math.min(w, x + 2 * t), edge = (px) => y + t - Math.min(t, Math.max(0, px - x)), low = (px) => y + t - Math.min(t, Math.max(0, px - x - t));
        const xs = [left, Math.min(right, Math.max(left, x + t)), right];
        polys.push([...xs.map((px) => [px, edge(px)]), ...xs.reverse().map((px) => [px, low(px)])]);
      }
      out.push(['Warning stripes', [{ t: 'poly', polys, fill: hot, opacity: o }]]);
    }
    if (s.rulersOn) {
      const near = Math.round(unit * 0.012), segs = [], marks = [], gap = 20;
      for (let y = m * 3; y <= h - m * 3; y += gap) { const long = Math.round((y - m * 3) / gap) % 5 === 0 ? 2 : 1; segs.push([near, y, near + 7 * long, y], [w - near, y, w - near - 7 * long, y]); }
      for (const [x, y] of [[m * 2, m * 2.6], [w - m * 2, m * 2.6], [m * 2, h - m * 2.6], [w - m * 2, h - m * 2.6]]) marks.push([x - 12, y, x + 12, y], [x, y - 12, x, y + 12]);
      out.push(['Rulers', [{ t: 'path', segs, stroke: ink, width: 1, opacity: 0.7 * o }, { t: 'path', segs: marks, stroke: hot, width: 2, opacity: o }]]);
    }
    if (s.brackets > 0 && points.length) {
      const segs = points.slice(0, s.brackets).flatMap((p) => {
        const r = Math.max(26, p.r * 1.8), a = r * 0.45;
        return [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => [[p.x + i * r, p.y + j * r, p.x + i * (r - a), p.y + j * r], [p.x + i * r, p.y + j * r, p.x + i * r, p.y + j * (r - a)]]);
      });
      out.push(['Target brackets', [{ t: 'path', segs, stroke: hot, width: 3, opacity: o }]]);
    }
    const foot = h - m - s.frameTextSize - unit * 0.03;
    if (s.barcodeOn) { // Decoration only: it holds no data.
      const rand = rng(s.seed + 5000), polys = [], tall = unit * 0.07, right = w - m, unitW = unit * 0.0022;
      for (let x = right - unit * 0.22; x < right - unitW * 4;) {
        const bar = unitW * (1 + Math.floor(rand() * 4));
        polys.push([[x, foot - tall], [x + bar, foot - tall], [x + bar, foot], [x, foot]]);
        x += bar + unitW * (1 + Math.floor(rand() * 3));
      }
      out.push(['Barcode', [{ t: 'poly', polys, fill: ink, opacity: o }]]);
    }
    if (s.headline.trim()) out.push(['Headline', [{ t: 'text', x: m, y: foot - (s.barcodeOn ? unit * 0.09 : 0), text: s.headline, size: s.headlineSize, anchor: 'start', fill: hot, opacity: o, bold: true }]]);
    return out;
  }

  /** Everything drawn above the picture, bottom to top, as named groups; empty groups are left out. */
  function buildScene(w, h, s, points, zones, field = null) {
    const { ink, bg } = colours(s), o = s.overlayOpacity, size = s.labelSize;
    const groups = [];
    const add = (name, items) => { if (items.length) groups.push({ name, items }); };
    const label = (x, y, str, opacity = o, anchor = 'start', px = size) => ({ t: 'text', x, y: y + px * 0.35, text: str, size: px, anchor, fill: ink, opacity });
    const line = (segs, width, opacity, dash) => ({ t: 'path', segs, stroke: ink, width, opacity, dash });
    const dot = (p, r, opacity, fill = ink) => ({ t: 'circle', x: p.x, y: p.y, r, fill, opacity });

    add('Pixel zones', zones.flatMap((z) => {
      const x0 = Math.max(0, z.x - s.zoneSize), y0 = Math.max(0, z.y - s.zoneSize);
      const box = { t: 'rect', x: x0, y: y0, w: Math.min(w, z.x + s.zoneSize) - x0, h: Math.min(h, z.y + s.zoneSize) - y0, stroke: ink, width: 1, opacity: 0.5 * o };
      return [...(s.zoneOutline ? [box] : []), label(z.x, z.y, position(z), o, 'middle')];
    }));

    add('Edge lines', edgeLines(field, w, h, s).flatMap((segs, i) => (segs.length
      ? [{ t: 'path', segs, stroke: s.edgeColour === 'accent' ? s.accent : ink, width: s.edgeWeight * [1, 0.7, 0.4][i], opacity: [0.95, 0.6, 0.3][i] * o }] : [])));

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
          dot(c, 2.25, 0.7 * o), label(c.x + arm + size * 0.5, c.y, position(c)));
      }
      if (s.chainMarks) circles.slice(1).flatMap((c, i) => intersections(circles[i], c)).forEach((p, i) =>
        items.push(dot(p, s.chainMarkSize, o), label(p.x + s.chainMarkSize + size * 0.5, p.y, `${i + 1} / ${position(p)}`)));
      add('Chain', items);
    }

    // One path: hundreds of separate lines would push PhotoCraft past its 2,000-element limit.
    const pairs = links(points, s.connectStyle, s.connectDistance);
    if (pairs.length) add('Connections', [line(pairs.map(([i, j]) => [points[i].x, points[i].y, points[j].x, points[j].y]), s.lineWeight, 0.8 * o)]);

    add('Points', points.flatMap((p) => {
      const stroke = s.pointColour === 'picture' ? tint(p.hex, bg) : ink;
      return [
      s.shape === 'square'
        ? { t: 'rect', x: p.x - p.r, y: p.y - p.r, w: 2 * p.r, h: 2 * p.r, stroke, width: s.stroke, opacity: (0.35 + 0.45 * p.score) * o }
        : { t: 'circle', x: p.x, y: p.y, r: p.r, stroke, width: s.stroke, opacity: (0.35 + 0.45 * p.score) * o },
      dot(p, 2.5, (0.7 + 0.3 * p.score) * o, stroke),
      ];
    }));
    const m = Math.round(Math.min(w, h) * 0.035), fs = s.frameTextSize;
    const frame = [
      [m, m + fs / 2, s.cornerTL, 'start'], [w - m, m + fs / 2, s.cornerTR, 'end'],
      [m, h - m - fs / 2, s.cornerBL, 'start'], [w - m, h - m - fs / 2, s.cornerBR, 'end'],
    ].filter((c) => c[2].trim()).map(([x, y, str, anchor]) => label(x, y, str, o, anchor, fs));
    const entries = points.map((p) => [p, pointLabel(p, s), size]).filter((l) => l[1]);
    const taken = [...groups.flatMap((g) => g.items), ...frame].filter((i) => i.t === 'text').map(textBox);
    add('Point labels', s.labelTidy
      ? tidyLabels(entries, points, taken, w, h, (x, y, str, anchor) => label(x, y, str, o, anchor))
      : entries.map(([p, str]) => label(p.x + p.r + size * 0.5, p.y, str)));
    for (const [name, items] of industrial(w, h, s, points)) add(name, items);
    add('Frame text', frame);
    return groups;
  }

  /** Reads a typed slider value: in range and on the slider's step, or null if it isn't a number. */
  function parseValue(c, str) {
    const t = str.trim().replace(',', '.');
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
    const v = Math.min(c.max, Math.max(c.min, +t));
    return +Math.min(c.max, c.min + Math.round((v - c.min) / c.step) * c.step).toFixed(4);
  }

  // When each group draws itself in, as shares of the whole loop.
  const TIMING = { 'Pixel zones': [0, 0.12], 'Frame text': [0, 0.12], 'Edge lines': [0.05, 0.6], 'Warning stripes': [0, 0.15], Rulers: [0, 0.3], 'Target brackets': [0.3, 0.6], Barcode: [0.1, 0.3], Headline: [0, 0.2], Crosshair: [0, 0.2], Chain: [0.05, 0.4], Points: [0.12, 0.5], Connections: [0.25, 0.65], 'Point labels': [0.35, 0.68] };
  const FADE = 0.9;

  /** The scene at `t` (0–1) of a loop: it draws itself, holds, then fades so the end meets the start. */
  function animate(scene, t) {
    const fade = Math.min(1, Math.max(0, (1 - t) / (1 - FADE)));
    if (t >= 0.68 && t <= FADE) return scene;
    const out = [];
    for (const { name, items } of scene) {
      const [from, to] = TIMING[name], span = (to - from) * 0.35;
      const at = (i, n) => { // Progress of the i-th of n parts, easing out.
        const p = Math.min(1, Math.max(0, (t - from - (to - from - span) * (n > 1 ? i / (n - 1) : 0)) / span));
        return 1 - (1 - p) ** 3;
      };
      const shown = items.flatMap((item, i) => {
        if (item.t === 'path') {
          const n = item.segs.length, own = items.length > 1 ? at(i, items.length) : 1;
          const segs = item.segs.flatMap(([a, b, c, d], k) => {
            const p = items.length > 1 ? own : at(k, n);
            return p > 0 ? [[a, b, a + (c - a) * p, b + (d - b) * p]] : [];
          });
          return segs.length && fade > 0 ? [{ ...item, segs, opacity: item.opacity * fade }] : [];
        }
        const p = at(i, items.length), next = { ...item, opacity: item.opacity * p * fade };
        if (p === 0 || fade === 0) return [];
        if (item.t === 'circle') next.r = item.r * p;
        if (item.t === 'rect') Object.assign(next, { x: item.x + (item.w * (1 - p)) / 2, y: item.y + (item.h * (1 - p)) / 2, w: item.w * p, h: item.h * p });
        return [next];
      });
      if (shown.length) out.push({ name, items: shown });
    }
    return out;
  }

  const PAGES = { a4: [2480, 3508], a3: [3508, 4961], a2: [4961, 7016] };

  /** Pixel size of a PNG export, and its DPI (0 for screen sizes). Print sizes fit inside the page. */
  function exportSize(choiceKey, w, h) {
    const page = PAGES[choiceKey], [pw, ph] = page ? (w > h ? [page[1], page[0]] : page) : [];
    const k = page ? Math.min(pw / w, ph / h) : +choiceKey;
    return { w: Math.round(w * k), h: Math.round(h * k), dpi: page ? 300 : 0 };
  }

  /** A copy of a PNG that also records its print resolution, which canvas exports leave out. */
  function withDpi(png, dpi) {
    const chunk = new Uint8Array(21), view = new DataView(chunk.buffer), perMetre = Math.round(dpi / 0.0254);
    view.setUint32(0, 9);
    chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
    view.setUint32(8, perMetre); view.setUint32(12, perMetre);
    chunk[16] = 1;
    let crc = ~0;
    for (const byte of chunk.subarray(4, 17)) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    view.setUint32(17, ~crc >>> 0);
    const out = new Uint8Array(png.length + 21), afterHeader = 33;
    out.set(png.subarray(0, afterHeader)); out.set(chunk, afterHeader); out.set(png.subarray(afterHeader), afterHeader + 21);
    return out;
  }

  const startLocked = () => new Set(SECTIONS.filter((s) => s.keep).map((s) => s.id));

  /** New values for every section that isn't locked. */
  function randomize(s, rand, locked = startLocked()) {
    const out = { ...s };
    for (const sec of SECTIONS) if (!sec.fixed && !locked.has(sec.id)) for (const c of sec.controls) {
      if (c.type === 'range') {
        const [lo, hi] = c.rnd, steps = Math.floor((hi - lo) / c.step + 1e-9);
        out[c.key] = +(lo + Math.floor(rand() * (steps + 1)) * c.step).toFixed(4);
      } else if (c.type === 'choice') { if (c.rnd.includes(s[c.key])) out[c.key] = c.rnd[Math.floor(rand() * c.rnd.length)]; }
      else if (c.type === 'toggle') out[c.key] = rand() < 0.65;
    }
    return out;
  }

  return { PALETTES, ARTBOARDS, SECTIONS, LOOKS, useLook, edgeField, edgeLines, colours, defaults, rng, tint, analyse, placePoints, connect, links, pointLabel, chain, intersections, buildScene, textWidth, animate, exportSize, withDpi, clean, createHistory, startLocked, parseValue, randomize };
});

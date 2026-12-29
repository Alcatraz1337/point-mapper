// Picture effects: film colour, motion blur, light trails and glitches, on RGBA pixels at artboard size.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Effects = factory();
})(globalThis, function () {
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  // Colour ramps from shadow to highlight: [brightness, colour].
  const RAMPS = {
    mono: [[0, '#000000'], [1, '#ffffff']],
    cold: [[0, '#05070a'], [0.25, '#0b3550'], [0.55, '#2487b0'], [0.8, '#9cc9cf'], [1, '#f3ead9']],
    ember: [[0, '#070404'], [0.35, '#5c0f08'], [0.65, '#e8480f'], [0.88, '#ffb566'], [1, '#fff2dc']],
    acid: [[0, '#040604'], [0.35, '#12351b'], [0.7, '#7be01c'], [0.9, '#d8ff4a'], [1, '#fbffe8']],
  };

  function ramp(stops) {
    const out = new Float32Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const v = i / 255, k = Math.max(1, stops.findIndex((s) => s[0] >= v)), [a, ca] = stops[k - 1], [b, cb] = stops[k];
      const t = (v - a) / (b - a), A = rgb(ca), B = rgb(cb);
      for (let c = 0; c < 3; c++) out[i * 3 + c] = A[c] + (B[c] - A[c]) * t;
    }
    return out;
  }

  function colour(d, s, { bg, ink }) {
    const hard = s.contrast * 2.2;
    if (hard > 0) {
      const curve = Uint8ClampedArray.from({ length: 256 }, (_, i) => {
        const v = i / 255, bent = 1 / (1 + Math.exp(-(v - 0.5) * (4 + 6 * s.contrast)));
        const lo = 1 / (1 + Math.exp(0.5 * (4 + 6 * s.contrast)));
        return 255 * (v + ((bent - lo) / (1 - 2 * lo) - v) * Math.min(1, hard));
      });
      for (let i = 0; i < d.length; i += 4) { d[i] = curve[d[i]]; d[i + 1] = curve[d[i + 1]]; d[i + 2] = curve[d[i + 2]]; }
    }
    if (s.grade === 'none') return;
    const dark = lum(...rgb(bg)) < lum(...rgb(ink)) ? [bg, ink] : [ink, bg];
    const map = ramp(RAMPS[s.grade] || [[0, dark[0]], [1, dark[1]]]);
    for (let i = 0; i < d.length; i += 4) {
      const k = Math.round(lum(d[i], d[i + 1], d[i + 2])) * 3;
      // Cold film keeps strong oranges and reds, so skin and lights still burn through the blue.
      const warm = s.grade === 'cold' ? smooth(d[i] - Math.max(d[i + 2], d[i + 1] * 1.1), 40, 110) : 0;
      for (let c = 0; c < 3; c++) d[i + c] = map[k + c] + (d[i + c] - map[k + c]) * warm;
    }
  }

  /** Half-size RGB copy. Soft effects are worked out at this size, for speed. */
  function shrink(d, w, h) {
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), out = new Float32Array(hw * hh * 3);
    for (let y = 0, o = 0; y < hh; y++) for (let x = 0; x < hw; x++, o += 3) {
      const x0 = x * 2, x1 = Math.min(w - 1, x0 + 1), y0 = y * 2, y1 = Math.min(h - 1, y0 + 1);
      const a = (y0 * w + x0) * 4, b = (y0 * w + x1) * 4, c = (y1 * w + x0) * 4, e = (y1 * w + x1) * 4;
      for (let k = 0; k < 3; k++) out[o + k] = (d[a + k] + d[b + k] + d[c + k] + d[e + k]) / 4;
    }
    return { px: out, w: hw, h: hh };
  }

  /** Calls `put(pixelOffset, r, g, b, x, y)` for every full-size pixel, reading a half-size layer smoothly. */
  function enlarge(half, w, h, put) {
    const { px, w: hw, h: hh } = half;
    for (let y = 0, i = 0; y < h; y++) {
      const sy = clamp((y - 0.5) / 2, 0, hh - 1), y0 = sy | 0, fy = sy - y0, r0 = y0 * hw, r1 = Math.min(hh - 1, y0 + 1) * hw;
      for (let x = 0; x < w; x++, i += 4) {
        const sx = clamp((x - 0.5) / 2, 0, hw - 1), x0 = sx | 0, fx = sx - x0, x1 = Math.min(hw - 1, x0 + 1);
        const a = (r0 + x0) * 3, b = (r0 + x1) * 3, c = (r1 + x0) * 3, e = (r1 + x1) * 3;
        const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, we = fx * fy;
        put(i, px[a] * wa + px[b] * wb + px[c] * wc + px[e] * we, px[a + 1] * wa + px[b + 1] * wb + px[c + 1] * wc + px[e + 1] * we, px[a + 2] * wa + px[b + 2] * wb + px[c + 2] * wc + px[e + 2] * we, x, y);
      }
    }
  }

  /** Three box blurs, close to a Gaussian, over `n` interleaved channels. */
  function soften(src, w, h, n, radius) {
    let a = src, b = new Float32Array(src.length);
    const r = Math.max(1, Math.round(radius));
    const pass = (from, to, len, lines, step, jump) => {
      for (let l = 0; l < lines; l++) for (let c = 0; c < n; c++) {
        const at = l * jump + c;
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += from[at + clamp(i, 0, len - 1) * step];
        for (let i = 0; i < len; i++) {
          to[at + i * step] = sum / (2 * r + 1);
          sum += from[at + Math.min(len - 1, i + r + 1) * step] - from[at + Math.max(0, i - r) * step];
        }
      }
    };
    a = Float32Array.from(src);
    for (let i = 0; i < 3; i++) { pass(a, b, w, h, n, w * n); pass(b, a, h, w, w * n, n); }
    return a;
  }

  function gradients({ px, w, h }) {
    const l = new Float32Array(w * h), gx = new Float32Array(w * h), gy = new Float32Array(w * h);
    for (let i = 0; i < l.length; i++) l[i] = lum(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
    const s = soften(l, w, h, 1, 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      gx[i] = s[y * w + Math.min(w - 1, x + 1)] - s[y * w + Math.max(0, x - 1)];
      gy[i] = s[Math.min(h - 1, y + 1) * w + x] - s[Math.max(0, y - 1) * w + x];
    }
    return { l, gx, gy };
  }

  /** Where each pixel looks for the next sample: straight back, out from a centre, or along nearby edges. */
  function stepMap(half, s, style, step) {
    const { w, h } = half, mx = new Float32Array(w * h), my = new Float32Array(w * h);
    const a = (s.motionAngle * Math.PI) / 180, dx = -Math.cos(a), dy = Math.sin(a); // The trail lies ahead, so samples come from behind.
    const cx = (s.centreX / 100) * w, cy = (s.centreY / 100) * h;
    if (style === 'zoom') {
      const k = step / (Math.hypot(w, h) / 2);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { mx[i] = x + (cx - x) * k; my[i] = y + (cy - y) * k; }
    } else if (style === 'flow') {
      // Structure tensor: the smoothed local edge direction and how sure of it we are.
      const { gx, gy } = gradients(half), t = new Float32Array(w * h * 3);
      for (let i = 0; i < gx.length; i++) { t[i * 3] = gx[i] * gx[i]; t[i * 3 + 1] = gx[i] * gy[i]; t[i * 3 + 2] = gy[i] * gy[i]; }
      const j = soften(t, w, h, 3, 5);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const xx = j[i * 3], xy = j[i * 3 + 1], yy = j[i * 3 + 2], sure = Math.hypot(xx - yy, 2 * xy) / (xx + yy + 2);
        const angle = 0.5 * Math.atan2(2 * xy, xx - yy) + Math.PI / 2;
        let tx = Math.cos(angle), ty = Math.sin(angle);
        const along = tx * dx + ty * dy;
        if (along < 0) { tx = -tx; ty = -ty; }
        // Edges square to the direction could go either way; easing them back to it avoids a visible seam.
        const follow = sure * smooth(Math.abs(along), 0, 0.5);
        tx = dx + (tx - dx) * follow; ty = dy + (ty - dy) * follow;
        const n = Math.hypot(tx, ty) || 1;
        mx[i] = x + (tx / n) * step; my[i] = y + (ty / n) * step;
      }
    } else for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { mx[i] = x + dx * step; my[i] = y + dy * step; }
    return { mx, my };
  }

  /**
   * A one-sided blur along a step map, fading towards its tail. Every pass doubles the reach by
   * following the map twice, so a 256-sample blur takes eight passes.
   */
  function smear(half, s, style, length, fade, normal = true) {
    const { w, h } = half, passes = Math.max(1, Math.ceil(Math.log2(Math.max(2, length)))), n = 2 ** passes;
    let { mx, my } = stepMap(half, s, style, length / n), a = half.px, total = 1;
    for (let p = 0; p < passes; p++) {
      const weight = Math.exp((-fade * 2 ** p) / n), b = new Float32Array(a.length), last = p === passes - 1;
      const nx = last ? null : new Float32Array(mx.length), ny = last ? null : new Float32Array(mx.length);
      for (let i = 0, o = 0; i < mx.length; i++, o += 3) {
        const sx = clamp(mx[i], 0, w - 1), sy = clamp(my[i], 0, h - 1), x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0;
        const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), A = y0 * w + x0, B = y0 * w + x1, C = y1 * w + x0, D = y1 * w + x1;
        const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
        for (let c = 0; c < 3; c++) b[o + c] = a[o + c] + weight * (a[A * 3 + c] * wa + a[B * 3 + c] * wb + a[C * 3 + c] * wc + a[D * 3 + c] * wd);
        if (!last) { nx[i] = mx[A] * wa + mx[B] * wb + mx[C] * wc + mx[D] * wd; ny[i] = my[A] * wa + my[B] * wb + my[C] * wc + my[D] * wd; }
      }
      a = b; mx = nx; my = ny; total *= 1 + weight;
    }
    if (normal) for (let i = 0; i < a.length; i++) a[i] /= total;
    return { px: a, w, h, total };
  }

  function motion(d, w, h, s) {
    const half = shrink(d, w, h), length = s.motionLength / 2;
    if (s.motionStyle !== 'none') {
      const cx = (s.centreX / 100) * w, cy = (s.centreY / 100) * h, reach = (s.sharpArea / 100) * Math.hypot(w, h) * 0.5;
      enlarge(smear(half, s, s.motionStyle, length, 1.6), w, h, (i, r, g, b, x, y) => {
        const keep = s.keepSharp * (1 - smooth(Math.hypot(x - cx, y - cy), reach * 0.35, reach));
        d[i] = r + (d[i] - r) * keep; d[i + 1] = g + (d[i + 1] - g) * keep; d[i + 2] = b + (d[i + 2] - b) * keep;
      });
    }
    if (s.lightTrails > 0) {
      const { l, gx, gy } = gradients(half), px = new Float32Array(half.px.length);
      for (let i = 0; i < l.length; i++) {
        const v = smooth(Math.hypot(gx[i], gy[i]), 14, 70) * smooth(l[i], 40, 190);
        for (let c = 0; c < 3; c++) px[i * 3 + c] = half.px[i * 3 + c] * v;
      }
      const style = s.motionStyle === 'none' ? 'drag' : s.motionStyle;
      const trail = smear({ ...half, px }, s, style, length * 1.6, 3), gain = 7 * s.lightTrails;
      enlarge(trail, w, h, (i, r, g, b) => {
        d[i] = 255 - (255 - d[i]) * Math.exp((-r * gain) / 255);
        d[i + 1] = 255 - (255 - d[i + 1]) * Math.exp((-g * gain) / 255);
        d[i + 2] = 255 - (255 - d[i + 2]) * Math.exp((-b * gain) / 255);
      });
    }
  }

  /** Halation: light from the highlights spreads through the film and comes back red-orange. */
  function glow(d, w, h, amount) {
    const half = shrink(d, w, h), lit = new Float32Array(half.px.length), size = Math.min(w, h) / 1200;
    for (let i = 0; i < lit.length; i += 3) lit[i] = lit[i + 1] = lit[i + 2] = smooth(lum(half.px[i], half.px[i + 1], half.px[i + 2]), 140, 235);
    const wide = soften(lit, half.w, half.h, 3, 18 * size), near = soften(lit, half.w, half.h, 3, 6 * size);
    for (let i = 0; i < lit.length; i += 3) { lit[i + 1] = near[i]; lit[i] = wide[i] + near[i] * 0.6; }
    enlarge({ ...half, px: lit }, w, h, (i, r, g) => {
      const dark = 1 - lum(d[i], d[i + 1], d[i + 2]) / 255, k = amount * dark * 255;
      d[i] += r * k * 0.95; d[i + 1] += (g * 0.3 + r * 0.08) * k; d[i + 2] -= g * k * 0.08;
    });
  }

  /** Pixel sorting: runs of mid-bright pixels in each column are put in order of brightness. */
  function sortPixels(d, w, h, amount, rand) {
    const most = Math.max(2, Math.round(h * 0.6 * amount)), run = [];
    for (let x = 0; x < w;) {
      const strip = 1 + Math.floor(rand() * 3), limit = most * (0.25 + 0.75 * rand()), on = rand() < 0.35 + 0.65 * amount;
      for (const end = Math.min(w, x + strip); x < end; x++) {
        if (!on) continue;
        for (let y = 0; y <= h; y++) {
          const i = (y * w + x) * 4, v = y < h ? lum(d[i], d[i + 1], d[i + 2]) : -1;
          if (v > 64 && v < 220 && run.length < limit) { run.push([v, d[i], d[i + 1], d[i + 2]]); continue; }
          const from = y - run.length;
          run.sort((a, b) => b[0] - a[0]).forEach((p, k) => { const o = ((from + k) * w + x) * 4; d[o] = p[1]; d[o + 1] = p[2]; d[o + 2] = p[3]; });
          run.length = 0;
        }
      }
    }
  }

  /** Slides horizontal bands sideways, wrapping round. */
  function slice(d, w, h, amount, rand) {
    const row = new Uint8ClampedArray(w * 4);
    for (let y = 0; y < h;) {
      const tall = Math.max(2, Math.round(h * (0.004 + 0.07 * rand() ** 2))), move = rand() < 0.2 + 0.4 * amount ? Math.round((rand() - 0.5) * w * 0.5 * amount) : 0;
      for (const end = Math.min(h, y + tall); y < end; y++) {
        if (!move) continue;
        const at = y * w * 4, by = (((move % w) + w) % w) * 4;
        row.set(d.subarray(at, at + w * 4));
        d.set(row.subarray(0, w * 4 - by), at + by);
        d.set(row.subarray(w * 4 - by), at);
      }
    }
  }

  /** Moves red one way and blue the other. */
  function split(d, w, h, by) {
    const from = d.slice();
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      d[i] = from[(y * w + Math.max(0, x - by)) * 4];
      d[i + 2] = from[(y * w + Math.min(w - 1, x + by)) * 4 + 2];
    }
  }

  /** A 45° dot screen: brighter areas get bigger dots. */
  function halftone(d, w, h, cell) {
    const from = d.slice(), k = Math.SQRT1_2;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const u = (x + y) * k, v = (y - x) * k, cu = (Math.floor(u / cell) + 0.5) * cell, cv = (Math.floor(v / cell) + 0.5) * cell;
      const o = (clamp(Math.round((cu + cv) * k), 0, h - 1) * w + clamp(Math.round((cu - cv) * k), 0, w - 1)) * 4;
      const l = lum(from[o], from[o + 1], from[o + 2]) / 255, edge = clamp(Math.sqrt(l) * cell * 0.72 - Math.hypot(u - cu, v - cv) + 0.5);
      for (let c = 0; c < 3; c++) d[i + c] = from[o + c] * (0.12 + 0.88 * edge) * (1 + 0.25 * edge);
    }
  }

  const active = (s) => s.grade !== 'none' || s.contrast > 0 || s.motionStyle !== 'none' || s.lightTrails > 0 || s.filmGlow > 0
    || s.pixelSort > 0 || s.slices > 0 || s.colourSplit > 0 || s.halftone > 0;

  /** Changes RGBA pixels in place. `rng(seed)` makes the random parts repeat exactly. */
  function apply(d, w, h, s, colours, rng) {
    colour(d, s, colours);
    if (s.motionStyle !== 'none' || s.lightTrails > 0) motion(d, w, h, s);
    if (s.filmGlow > 0) glow(d, w, h, s.filmGlow);
    if (s.pixelSort > 0) sortPixels(d, w, h, s.pixelSort, rng(s.glitchSeed));
    if (s.slices > 0) slice(d, w, h, s.slices, rng(s.glitchSeed + 1000));
    if (s.colourSplit > 0) split(d, w, h, Math.round(s.colourSplit));
    if (s.halftone > 0) halftone(d, w, h, Math.max(3, s.halftone));
  }

  return { active, apply };
});

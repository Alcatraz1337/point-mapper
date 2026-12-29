// Draws a scene from core.js to a canvas, or writes it as SVG; plus the picture's pixel effects.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Render = factory();
})(globalThis, function () {
  const FONT = 'Arial, sans-serif';

  function paint(ctx, scene) {
    for (const { items } of scene) for (const i of items) {
      ctx.globalAlpha = i.opacity;
      if (i.t === 'text') {
        ctx.font = `${i.size}px ${FONT}`;
        ctx.textAlign = { start: 'left', middle: 'center', end: 'right' }[i.anchor];
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = i.fill;
        ctx.fillText(i.text, i.x, i.y);
        continue;
      }
      ctx.beginPath();
      if (i.t === 'circle') ctx.arc(i.x, i.y, i.r, 0, Math.PI * 2);
      else if (i.t === 'rect') ctx.rect(i.x, i.y, i.w, i.h);
      else for (const [x1, y1, x2, y2] of i.segs) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
      if (i.fill) { ctx.fillStyle = i.fill; ctx.fill(); }
      if (i.stroke) {
        ctx.strokeStyle = i.stroke;
        ctx.lineWidth = i.width;
        ctx.setLineDash(i.dash || []);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }

  const n = (v) => String(+v.toFixed(2));
  const esc = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function element(i) {
    if (i.t === 'text') return `<text x="${n(i.x)}" y="${n(i.y)}" font-family="${FONT}" font-size="${n(i.size)}" text-anchor="${i.anchor}" fill="${i.fill}" fill-opacity="${n(i.opacity)}">${esc(i.text)}</text>`;
    const fill = i.fill ? `fill="${i.fill}" fill-opacity="${n(i.opacity)}"` : 'fill="none"';
    const stroke = i.stroke ? ` stroke="${i.stroke}" stroke-opacity="${n(i.opacity)}" stroke-width="${n(i.width)}"${i.dash ? ` stroke-dasharray="${i.dash.map(n).join(' ')}"` : ''}` : '';
    if (i.t === 'circle') return `<circle cx="${n(i.x)}" cy="${n(i.y)}" r="${n(i.r)}" ${fill}${stroke}/>`;
    if (i.t === 'rect') return `<rect x="${n(i.x)}" y="${n(i.y)}" width="${n(i.w)}" height="${n(i.h)}" ${fill}${stroke}/>`;
    return `<path d="${i.segs.map(([a, b, c, d]) => `M${n(a)} ${n(b)}L${n(c)} ${n(d)}`).join('')}" ${fill}${stroke}/>`;
  }

  function toSVG(scene, w, h, picture) {
    const groups = scene.map((g) => `<g id="${g.name}">\n${g.items.map(element).join('\n')}\n</g>`);
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<g id="Picture">
<image x="0" y="0" width="${w}" height="${h}" xlink:href="${picture}"/>
</g>
${groups.join('\n')}
</svg>
`;
  }

  /** Averages `px`-sized cells of an RGBA buffer inside squares of half-width `half`. */
  function mosaic(d, w, h, zones, px, half) {
    for (const z of zones) {
      const x0 = Math.max(0, Math.round(z.x - half)), y0 = Math.max(0, Math.round(z.y - half));
      const x1 = Math.min(w, Math.round(z.x + half)), y1 = Math.min(h, Math.round(z.y + half));
      for (let cy = y0; cy < y1; cy += px) for (let cx = x0; cx < x1; cx += px) {
        const ex = Math.min(x1, cx + px), ey = Math.min(y1, cy + px), sum = [0, 0, 0];
        for (let y = cy; y < ey; y++) for (let x = cx; x < ex; x++) for (let c = 0; c < 3; c++) sum[c] += d[(y * w + x) * 4 + c];
        const count = (ex - cx) * (ey - cy);
        for (let y = cy; y < ey; y++) for (let x = cx; x < ex; x++) for (let c = 0; c < 3; c++) d[(y * w + x) * 4 + c] = sum[c] / count;
      }
    }
  }

  /** Adds the same monochrome film grain every time; `amount` is 0–1. */
  function grain(d, amount) {
    if (amount <= 0) return;
    let t = 0x9e3779b9;
    for (let i = 0; i < d.length; i += 4) {
      t ^= t << 13; t ^= t >>> 17; t ^= t << 5;
      const v = ((t >>> 0) / 4294967296 - 0.5) * 150 * amount;
      d[i] += v; d[i + 1] += v; d[i + 2] += v;
    }
  }

  return { paint, toSVG, mosaic, grain };
});

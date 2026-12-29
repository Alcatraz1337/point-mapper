(() => {
  const { ARTBOARDS, SECTIONS } = Core;
  const $ = (id) => document.getElementById(id);
  // CPU drawing throughout: Chromium's GPU and CPU edges differ, so a saved PNG could differ from the preview.
  const board = $('board'), ctx = board.getContext('2d', { willReadFrequently: true });
  const base = document.createElement('canvas'), baseCtx = base.getContext('2d', { willReadFrequently: true });
  let settings = Core.defaults();
  let picture = null; // { bitmap, name, id }
  let zones = [];
  let queued = false, loads = 0;
  const cache = {};

  /** Recomputes `make()` only when `key` changes. */
  function memo(slot, key, make) {
    const k = JSON.stringify(key);
    if (cache[slot]?.k !== k) cache[slot] = { k, v: make() };
    return cache[slot].v;
  }

  function size() { return ARTBOARDS[settings.artboard]; }

  /** Fills the base canvas with the picture, cropped to cover the artboard. */
  function drawPicture(w, h, opacity) {
    base.width = w; base.height = h;
    baseCtx.fillStyle = Core.colours(settings).bg;
    baseCtx.fillRect(0, 0, w, h);
    const { bitmap } = picture, iw = bitmap.width, ih = bitmap.height, k = Math.max(w / iw, h / ih);
    baseCtx.globalAlpha = opacity;
    baseCtx.imageSmoothingQuality = 'high';
    baseCtx.drawImage(bitmap, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
    baseCtx.globalAlpha = 1;
  }

  function render() {
    queued = false;
    const { w, h } = size(), s = settings, { bg } = Core.colours(s);
    if (board.width !== w || board.height !== h) { board.width = w; board.height = h; }
    $('empty').hidden = !!picture;
    for (const id of ['png', 'svg', 'photocraft']) $(id).disabled = !picture;
    $('zoneCount').textContent = zones.length === 1 ? '1 zone placed' : `${zones.length} zones placed`;
    $('undoZone').disabled = $('clearZones').disabled = !zones.length;
    if (!picture) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      return null;
    }
    const blocks = memo('blocks', [picture.id, w, h, s.blockSize, bg], () => {
      cache.base = null;
      drawPicture(w, h, 1);
      return Core.analyse(baseCtx.getImageData(0, 0, w, h).data, w, h, s.blockSize);
    });
    memo('base', [picture.id, w, h, bg, s.imageOpacity, s.noise, zones, zones.length && [s.pixelSize, s.zoneSize]], () => {
      drawPicture(w, h, s.imageOpacity);
      if (zones.length || s.noise > 0) {
        const px = baseCtx.getImageData(0, 0, w, h);
        Render.mosaic(px.data, w, h, zones, s.pixelSize, s.zoneSize);
        Render.grain(px.data, s.noise);
        baseCtx.putImageData(px, 0, 0);
      }
      return true;
    });
    const points = Core.placePoints(blocks, s), scene = Core.buildScene(w, h, s, points, zones);
    ctx.drawImage(base, 0, 0);
    Render.paint(ctx, scene);
    return scene;
  }
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };

  function say(message, error = false) {
    $('status').textContent = message;
    $('status').classList.toggle('error', error);
  }

  async function load(blob, name) {
    const mine = ++loads, url = URL.createObjectURL(blob), image = new Image();
    try {
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('no size');
      // One fixed decode: Chromium may re-decode an <img> later with slightly different pixels.
      const bitmap = await createImageBitmap(image);
      if (mine !== loads) return bitmap.close();
      picture?.bitmap.close();
      picture = { bitmap, name: name.replace(/\.[^.]+$/, '') || 'picture', id: mine };
      zones = [];
      say(`${name}, ${bitmap.width} × ${bitmap.height}`);
      redraw();
    } catch {
      if (mine === loads) say(`Couldn't open ${name}. Try a PNG, JPEG or WebP picture.`, true);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const mime = (name) => (/\.svg$/i.test(name) ? 'image/svg+xml' : '');

  async function openPicture() {
    const f = await window.desktop.openPicture();
    if (f) await load(new Blob([f.bytes], { type: mime(f.name) }), f.name);
  }

  const svgText = () => { const scene = render(), { w, h } = size(); return Render.toSVG(scene, w, h, base.toDataURL('image/png')); };

  async function savePNG() {
    render();
    const blob = await new Promise((r) => board.toBlob(r, 'image/png'));
    const saved = await window.desktop.save('png', `${picture.name}-points`, new Uint8Array(await blob.arrayBuffer()));
    if (saved) say(`Saved ${saved}`);
  }
  async function saveSVG() {
    const saved = await window.desktop.save('svg', `${picture.name}-points`, svgText());
    if (saved) say(`Saved ${saved}`);
  }
  async function sendToPhotoCraft() {
    if (await window.desktop.openInPhotoCraft(`${picture.name}-points`, svgText())) say('Sent to PhotoCraft');
  }

  /** Runs one button or menu action, reporting failures in the status line. */
  function run(action) {
    document.activeElement?.blur(); // Menu shortcuts don't move focus, so apply a half-typed value first.
    const needsPicture = action !== 'open';
    if (needsPicture && !picture) return say('Open a picture first.', true);
    const [fn, failed] = {
      open: [openPicture, "Couldn't open that file"], png: [savePNG, "Couldn't save the PNG"],
      svg: [saveSVG, "Couldn't save the SVG"], photocraft: [sendToPhotoCraft, "Couldn't start PhotoCraft"],
    }[action];
    fn().catch((e) => say(`${failed}: ${e.message}`, true));
  }

  function el(tag, props = {}, ...children) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...children);
    return e;
  }

  const sync = [];
  const gates = [];
  const refreshGates = () => gates.forEach((f) => f());
  /** Greys out a control whose `when` condition isn't met. */
  function gate(c, row) {
    if (c.when) gates.push(() => {
      const off = settings[c.when[0]] !== c.when[1];
      row.classList.toggle('off', off);
      row.querySelectorAll('input, select').forEach((i) => { i.disabled = off; });
    });
    return row;
  }

  function control(c) {
    const set = (v) => {
      if (c.key === 'artboard') { // Keep zones over the same part of the composition.
        const from = size(), to = ARTBOARDS[v];
        zones = zones.map((z) => ({ x: (z.x / from.w) * to.w, y: (z.y / from.h) * to.h }));
      }
      settings = { ...settings, [c.key]: v };
      refreshGates();
      redraw();
    };
    if (c.type === 'color') {
      const input = el('input', { type: 'color', oninput: () => {
        // Editing either colour starts a custom palette from the one on screen.
        const { ink, bg } = Core.colours(settings);
        settings = { ...settings, customInk: ink, customBg: bg, palette: 'custom', [c.key]: input.value };
        syncAll();
        redraw();
      } });
      sync.push(() => { input.value = Core.colours(settings)[c.key === 'customInk' ? 'ink' : 'bg']; });
      return el('label', { className: 'swatch' }, c.label, input);
    }
    if (c.type === 'toggle') {
      const input = el('input', { type: 'checkbox', onchange: () => set(input.checked) });
      sync.push(() => { input.checked = settings[c.key]; });
      return el('label', { className: 'check' }, input, c.label);
    }
    const head = el('span', {}, c.label);
    let input;
    if (c.type === 'range') {
      const digits = (String(c.step).split('.')[1] || '').length;
      const field = el('input', { type: 'text', className: 'value', inputMode: 'decimal', title: 'Click to type a value' });
      field.setAttribute('aria-label', `${c.label} value`);
      const show = () => { field.value = settings[c.key].toFixed(digits); };
      const commit = (v) => { if (v !== null && v !== settings[c.key]) { set(v); input.value = v; } show(); };
      field.onfocus = () => field.select();
      field.onblur = () => commit(Core.parseValue(c, field.value));
      field.onkeydown = (e) => {
        if (e.key === 'Enter') field.blur(); // Blur applies it, and the next click selects the whole value again.
        else if (e.key === 'Escape') { show(); field.blur(); }
        else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const from = Core.parseValue(c, field.value) ?? settings[c.key], by = (e.shiftKey ? 10 : 1) * c.step;
          commit(Core.parseValue(c, (from + (e.key === 'ArrowUp' ? by : -by)).toFixed(4)));
          field.select();
        }
      };
      input = el('input', { type: 'range', min: c.min, max: c.max, step: c.step, oninput: () => { set(+input.value); show(); } });
      input.setAttribute('aria-label', c.label);
      head.append(field);
      sync.push(show);
    } else if (c.type === 'choice') {
      input = el('select', { onchange: () => { set(input.value); if (c.key === 'palette') syncAll(); } }, ...c.options.map(([value, label]) => el('option', { value }, label)));
    } else {
      input = el('input', { type: 'text', maxLength: 80, oninput: () => set(input.value) });
    }
    sync.push(() => { input.value = settings[c.key]; });
    // A <label> would send clicks on the name to the number field, so sliders use a plain row.
    return el(c.type === 'range' ? 'div' : 'label', { className: 'row' }, head, input);
  }

  const syncAll = () => { sync.forEach((f) => f()); refreshGates(); };

  const startOpen = ['image', 'artboard', 'palette', 'detection', 'shapes', 'connections'];
  for (const s of SECTIONS) {
    const body = el('div', { className: 'body' }, ...s.controls.map((c) => gate(c, control(c))));
    if (s.id === 'pixelate') {
      body.prepend(el('p', { className: 'hint' }, 'Click the artboard to pixelate an area.'));
      body.append(
        el('div', { className: 'pair' },
          el('button', { id: 'undoZone', onclick: () => { zones = zones.slice(0, -1); redraw(); } }, 'Undo'),
          el('button', { id: 'clearZones', onclick: () => { zones = []; redraw(); } }, 'Clear')),
        el('p', { id: 'zoneCount', className: 'hint' }));
    }
    if (s.id === 'shapes') body.querySelector('input[type=text]:not(.value)').title = 'Can include {x} {y} {hex} {light} {rank}';
    $('controls').append(el('details', { open: startOpen.includes(s.id) }, el('summary', {}, s.title), body));
  }
  syncAll();

  $('random').onclick = () => {
    settings = Core.randomize(settings, Math.random);
    syncAll();
    redraw();
  };
  for (const id of ['open', 'png', 'svg', 'photocraft']) $(id).onclick = () => run(id);
  window.desktop.onMenu(run);

  board.onclick = (e) => {
    if (!picture) return;
    const r = board.getBoundingClientRect();
    zones = [...zones, { x: ((e.clientX - r.left) / r.width) * board.width, y: ((e.clientY - r.top) / r.height) * board.height }];
    redraw();
  };

  // Drops anywhere in the window count; preventing the default stops Electron opening the file itself.
  addEventListener('dragover', (e) => { e.preventDefault(); $('stage').classList.add('drag'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('stage').classList.remove('drag'); });
  addEventListener('drop', (e) => {
    e.preventDefault();
    $('stage').classList.remove('drag');
    const f = e.dataTransfer.files[0];
    if (f) load(f, f.name);
    else say('Drop a picture file from your computer.', true);
  });
  addEventListener('paste', (e) => {
    const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); load(f, f.name || 'Pasted picture'); }
  });

  render();
})();

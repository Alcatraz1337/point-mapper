(() => {
  const { ARTBOARDS, SECTIONS } = Core;
  const $ = (id) => document.getElementById(id);
  // CPU drawing throughout: Chromium's GPU and CPU edges differ, so a saved PNG could differ from the preview.
  const board = $('board'), ctx = board.getContext('2d', { willReadFrequently: true });
  const base = document.createElement('canvas'), baseCtx = base.getContext('2d', { willReadFrequently: true });
  const styled = document.createElement('canvas'), styledCtx = styled.getContext('2d', { willReadFrequently: true });
  let settings = Core.defaults();
  let picture = null; // { bitmap, name, id }
  let zones = [];
  let queued = false, loads = 0;
  let playing = false, playStart = 0;
  let encoding = null; // { cancelled } while a video is being made
  let looks = {};
  const locked = Core.startLocked();
  const history = Core.createHistory();
  const cache = {};

  /** Recomputes `make()` only when `key` changes. */
  function memo(slot, key, make) {
    const k = JSON.stringify(key);
    if (cache[slot]?.k !== k) cache[slot] = { k, v: make() };
    return cache[slot].v;
  }

  function size() { return ARTBOARDS[settings.artboard]; }

  /** Call before any change that Undo should bring back. */
  const remember = (tag) => history.record({ settings, zones }, tag, performance.now());

  /** Switches settings, keeping zones over the same part of the composition if the artboard changes. */
  function apply(next) {
    const from = size(), to = ARTBOARDS[next.artboard];
    if (from !== to) zones = zones.map((z) => ({ x: (z.x / from.w) * to.w, y: (z.y / from.h) * to.h }));
    settings = next;
  }

  const EFFECT_KEYS = SECTIONS.filter((x) => ['motion', 'film', 'glitch'].includes(x.id)).flatMap((x) => x.controls.map((c) => c.key));

  /** Fills a canvas with a picture, cropped to cover it. */
  function drawPicture(c, w, h, opacity, bitmap = picture.bitmap) {
    c.canvas.width = w; c.canvas.height = h;
    c.fillStyle = Core.colours(settings).bg;
    c.fillRect(0, 0, w, h);
    const iw = bitmap.width, ih = bitmap.height, k = Math.max(w / iw, h / ih);
    c.globalAlpha = opacity;
    c.imageSmoothingQuality = 'high';
    c.drawImage(bitmap, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
    c.globalAlpha = 1;
  }

  /** The finished picture layer (opacity, pixel zones, noise), `k` times the artboard size. */
  function drawBase(c, w, h, k) {
    const s = settings;
    if (Effects.active(s)) {
      // Effects are made at artboard size whatever the export, so every size looks like the preview.
      const { w: aw, h: ah } = size(), colours = Core.colours(s);
      memo('styled', [picture.id, aw, ah, colours, EFFECT_KEYS.map((key) => s[key])], () => {
        drawPicture(styledCtx, aw, ah, 1);
        const px = styledCtx.getImageData(0, 0, aw, ah);
        Effects.apply(px.data, aw, ah, s, colours, Core.rng);
        styledCtx.putImageData(px, 0, 0);
        return true;
      });
      drawPicture(c, w, h, s.imageOpacity, styled);
    } else drawPicture(c, w, h, s.imageOpacity);
    if (!zones.length && s.noise <= 0) return;
    const px = c.getImageData(0, 0, w, h);
    Render.mosaic(px.data, w, h, zones.map((z) => ({ x: z.x * k, y: z.y * k })), s.pixelSize * k, s.zoneSize * k);
    Render.grain(px.data, s.noise, w, h, k);
    c.putImageData(px, 0, 0);
  }

  function render() {
    queued = false;
    const { w, h } = size(), s = settings, { bg } = Core.colours(s);
    if (board.width !== w || board.height !== h) { board.width = w; board.height = h; }
    $('empty').hidden = !!picture;
    for (const id of ['play', 'png', 'svg', 'video', 'photocraft']) $(id).disabled = !picture;
    $('undo').disabled = !history.canUndo();
    $('redo').disabled = !history.canRedo();
    $('zoneCount').textContent = zones.length === 1 ? '1 zone placed' : `${zones.length} zones placed`;
    $('undoZone').disabled = $('clearZones').disabled = !zones.length;
    if (!picture) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      return null;
    }
    const blocks = memo('blocks', [picture.id, w, h, s.blockSize, bg], () => {
      cache.base = null;
      drawPicture(baseCtx, w, h, 1);
      return Core.analyse(baseCtx.getImageData(0, 0, w, h).data, w, h, s.blockSize);
    });
    const field = s.edgeStyle === 'none' ? null : memo('field', [picture.id, w, h, bg], () => {
      cache.base = null;
      drawPicture(baseCtx, w, h, 1);
      return Core.edgeField(baseCtx.getImageData(0, 0, w, h).data, w, h);
    });
    memo('base', [picture.id, w, h, bg, s.imageOpacity, s.noise, Core.colours(s), EFFECT_KEYS.map((key) => s[key]), zones, zones.length && [s.pixelSize, s.zoneSize]], () => {
      drawBase(baseCtx, w, h, 1);
      return true;
    });
    const scene = memo('scene', [picture.id, s, zones], () => Core.buildScene(w, h, s, Core.placePoints(blocks, s), zones, field));
    ctx.drawImage(base, 0, 0);
    const t = playing ? ((performance.now() - playStart) / 1000 / s.videoSeconds) % 1 : null;
    Render.paint(ctx, playing ? Core.animate(scene, t) : scene);
    if (playing) redraw();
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
      history.map((h) => ({ ...h, zones: [] })); // Old zones belong to the old picture.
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

  const svgText = () => { const scene = render(), { w, h } = size(); return Render.toSVG(scene, w, h, settings.exportPicture ? base.toDataURL('image/png') : null); };

  async function savePNG() {
    const scene = render(), { w, h } = size(), out = Core.exportSize(settings.pngSize, w, h);
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true });
    if (settings.exportPicture) drawBase(c, out.w, out.h, out.w / w);
    else { canvas.width = out.w; canvas.height = out.h; }
    c.scale(out.w / w, out.h / h);
    Render.paint(c, scene);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('the picture is too large for this computer');
    let bytes = new Uint8Array(await blob.arrayBuffer());
    if (out.dpi) bytes = Core.withDpi(bytes, out.dpi);
    const saved = await window.desktop.save('png', `${picture.name}-points`, bytes);
    if (saved) say(`Saved ${saved}, ${out.w} × ${out.h}`);
  }

  /** Encodes one loop of the animation. Works from copies, so the controls stay usable meanwhile. */
  async function saveVideo() {
    if (encoding) { encoding.cancelled = true; return; }
    const job = encoding = { cancelled: false };
    $('video').textContent = 'Cancel video';
    let output = null;
    try {
      const FPS = 30, scene = render(), { w, h } = size(), { videoFormat, videoSeconds } = settings, name = picture.name;
      const still = document.createElement('canvas'), canvas = document.createElement('canvas');
      still.width = canvas.width = w; still.height = canvas.height = h;
      still.getContext('2d').drawImage(base, 0, 0);
      const c = canvas.getContext('2d', { willReadFrequently: true });
      const mp4 = videoFormat === 'mp4', codec = mp4 ? 'avc' : 'vp9', bitrate = 12e6;
      if (!(await Mediabunny.canEncodeVideo(codec, { width: w, height: h, bitrate }))) throw new Error(`this computer can't make ${mp4 ? 'MP4' : 'WebM'} video at this size; try ${mp4 ? 'WebM' : 'MP4'}`);
      output = new Mediabunny.Output({ format: mp4 ? new Mediabunny.Mp4OutputFormat({ fastStart: 'in-memory' }) : new Mediabunny.WebMOutputFormat(), target: new Mediabunny.BufferTarget() });
      const source = new Mediabunny.CanvasSource(canvas, { codec, bitrate });
      output.addVideoTrack(source, { frameRate: FPS });
      await output.start();
      const frames = videoSeconds * FPS;
      for (let i = 0; i < frames; i++) {
        c.drawImage(still, 0, 0);
        Render.paint(c, Core.animate(scene, i / frames));
        await source.add(i / FPS, 1 / FPS);
        if (i % 5 === 0) {
          say(`Making video, ${Math.round((i / frames) * 100)}%`);
          await new Promise((r) => setTimeout(r)); // Let the window respond.
        }
        if (job.cancelled) { await output.cancel(); say('Video cancelled'); return; }
      }
      await output.finalize();
      const saved = await window.desktop.save(videoFormat, `${name}-points`, new Uint8Array(output.target.buffer));
      say(saved ? `Saved ${saved}` : 'Video not saved');
    } catch (e) {
      if (output && output.state !== 'finalized') await output.cancel().catch(() => {});
      throw e;
    } finally {
      encoding = null;
      $('video').textContent = 'Save video';
    }
  }

  async function togglePlay() {
    playing = !playing;
    playStart = performance.now();
    $('play').textContent = playing ? 'Stop' : 'Play';
    redraw();
  }
  async function saveSVG() {
    const saved = await window.desktop.save('svg', `${picture.name}-points`, svgText());
    if (saved) say(`Saved ${saved}`);
  }
  async function sendToPhotoCraft() {
    if (await window.desktop.openInPhotoCraft(`${picture.name}-points`, svgText())) say('Sent to PhotoCraft');
  }

  function restore(state) {
    if (!state) return;
    ({ settings, zones } = state);
    syncAll();
    redraw();
  }

  /** Runs one button or menu action, reporting failures in the status line. */
  function run(action) {
    const focus = document.activeElement;
    if ((action === 'undo' || action === 'redo') && focus?.type === 'text' && !focus.classList.contains('value')) return document.execCommand(action);
    document.activeElement?.blur(); // Menu shortcuts don't move focus, so apply a half-typed value first.
    if (action === 'undo') return restore(history.undo({ settings, zones }));
    if (action === 'redo') return restore(history.redo({ settings, zones }));
    const needsPicture = action !== 'open';
    if (needsPicture && !picture) return say('Open a picture first.', true);
    const [fn, failed] = {
      open: [openPicture, "Couldn't open that file"], png: [savePNG, "Couldn't save the PNG"],
      svg: [saveSVG, "Couldn't save the SVG"], video: [saveVideo, "Couldn't make the video"], play: [togglePlay, "Couldn't play"], photocraft: [sendToPhotoCraft, "Couldn't start PhotoCraft"],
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
      remember(c.key);
      apply({ ...settings, [c.key]: v });
      refreshGates();
      redraw();
    };
    if (c.type === 'color') {
      const input = el('input', { type: 'color', oninput: () => {
        if (!c.palette) { set(input.value); return; }
        // Editing either colour starts a custom palette from the one on screen.
        remember(c.key);
        const { ink, bg } = Core.colours(settings);
        settings = { ...settings, customInk: ink, customBg: bg, palette: 'custom', [c.key]: input.value };
        syncAll();
        redraw();
      } });
      sync.push(() => { input.value = !c.palette ? settings[c.key] : Core.colours(settings)[c.key === 'customInk' ? 'ink' : 'bg']; });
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

  /** The padlock that keeps a section out of Randomize all. */
  function lockButton(s) {
    const b = el('button', { type: 'button', className: 'lock' });
    b.innerHTML = '<svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="1"/><path class="shut" d="M5 7V5a3 3 0 0 1 6 0v2"/><path class="open" d="M5 7V4a3 3 0 0 1 6-.5"/></svg>';
    const show = () => {
      b.setAttribute('aria-pressed', locked.has(s.id));
      b.setAttribute('aria-label', `Lock ${s.title}`);
      b.title = locked.has(s.id) ? 'Locked: Randomize all leaves this alone' : 'Unlocked: Randomize all can change this';
    };
    b.onclick = (e) => {
      e.preventDefault(); // Don't fold the section.
      if (!locked.delete(s.id)) locked.add(s.id);
      show();
    };
    show();
    return b;
  }

  const syncAll = () => { sync.forEach((f) => f()); refreshGates(); };

  const startOpen = ['image', 'artboard', 'motion', 'edges'];
  for (const s of SECTIONS) {
    const body = el('div', { className: 'body' }, ...s.controls.map((c) => gate(c, control(c))));
    if (s.id === 'pixelate') {
      body.prepend(el('p', { className: 'hint' }, 'Click the artboard to pixelate an area.'));
      body.append(
        el('div', { className: 'pair' },
          el('button', { id: 'undoZone', onclick: () => { remember('zones-'); zones = zones.slice(0, -1); redraw(); } }, 'Remove last'),
          el('button', { id: 'clearZones', onclick: () => { remember('zones0'); zones = []; redraw(); } }, 'Clear')),
        el('p', { id: 'zoneCount', className: 'hint' }));
    }
    if (s.id === 'shapes') body.querySelector('input[type=text]:not(.value)').title = 'Can include {x} {y} {hex} {light} {rank}';
    $('controls').append(el('details', { open: startOpen.includes(s.id) }, el('summary', {}, s.title, ...(s.fixed ? [] : [lockButton(s)])), body));
  }
  syncAll();

  const EXPORT_KEYS = SECTIONS.find((s) => s.id === 'export').controls.map((c) => c.key);

  function listLooks(selected = '') {
    const names = Object.keys(looks).sort((a, b) => a.localeCompare(b));
    $('looks').replaceChildren(el('option', { value: '' }, 'Choose a look'),
      ...(names.length ? [el('optgroup', { label: 'Yours' }, ...names.map((n) => el('option', { value: n }, n)))] : []),
      el('optgroup', { label: 'Ready-made' }, ...Object.keys(Core.LOOKS).map((n) => { const o = el('option', { value: `ready:${n}` }, n); o.dataset.ready = n; return o; })));
    $('looks').value = selected;
    $('deleteLook').disabled = !selected;
  }

  async function storeLooks(next, selected, message) {
    try {
      await window.desktop.writeLooks(next);
      looks = next;
      listLooks(selected);
      say(message);
    } catch (e) {
      say(`Couldn't save your looks: ${e.message}`, true);
    }
  }

  $('looks').onchange = () => {
    const name = $('looks').value, { ready } = $('looks').selectedOptions[0].dataset;
    if (ready) {
      $('lookName').value = '';
      $('deleteLook').disabled = true;
      remember('look' + performance.now());
      apply(Core.useLook(ready, settings));
      syncAll();
      redraw();
      return;
    }
    $('lookName').value = name;
    $('deleteLook').disabled = !name;
    if (!name) return;
    remember('look');
    const keep = Object.fromEntries(EXPORT_KEYS.map((k) => [k, settings[k]])); // A look is about the drawing, not the file.
    apply({ ...Core.clean(looks[name]), ...keep });
    syncAll();
    redraw();
  };
  $('saveLook').onclick = () => {
    const name = $('lookName').value.trim();
    if (!name) { $('lookName').focus(); return say('Give the look a name first.', true); }
    const replaced = Object.hasOwn(looks, name);
    storeLooks({ ...looks, [name]: settings }, name, replaced ? `Updated “${name}”` : `Saved “${name}”`);
  };
  $('lookName').onkeydown = (e) => { if (e.key === 'Enter') $('saveLook').click(); };
  $('deleteLook').onclick = () => { // The name stays in the box, so Save look brings it back if this was a slip.
    const name = $('looks').value, { [name]: _gone, ...rest } = looks;
    storeLooks(rest, '', `Deleted “${name}”. Press Save look to bring it back.`);
  };
  listLooks();
  window.desktop.readLooks().then((saved) => {
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) looks = saved;
    listLooks();
  }).catch((e) => say(`Couldn't read your saved looks: ${e.message}`, true));

  $('random').onclick = () => {
    remember('random' + performance.now()); // Every press is its own step.
    apply(Core.randomize(settings, Math.random, locked));
    syncAll();
    redraw();
  };
  for (const id of ['open', 'undo', 'redo', 'play', 'png', 'svg', 'video', 'photocraft']) $(id).onclick = () => run(id);
  window.desktop.onMenu(run);

  board.onclick = (e) => {
    if (!picture) return;
    remember('zone' + zones.length);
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

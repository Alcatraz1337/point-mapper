# Point Mapper Implementation Plan

> **For agentic workers:** Implemented natively with superpowers:executing-plans.

**Goal:** A portable Windows app that turns a local picture into a circle-map composition and exports PNG and PhotoCraft-ready SVG.

**Architecture:** Electron shell (`main.js`, `preload.js`) around a plain HTML window. `src/core.js` is pure logic that yields one scene (groups of circles, rects, paths, text); `src/render.js` paints that scene or writes it as SVG.

**Tech Stack:** Electron, electron-builder, Node's test runner. No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-29-circle-mapper-design.md`

## Global Constraints

- No network access; the window has no Node or file access.
- Fresh code; no assets, name or source from the reference site.
- SVG stays under 2,000 elements (PhotoCraft flattens above that): connections are one path, max 300 circles.
- Text opens in PhotoCraft as editable outlines, not live type (confirmed on 0.23.1).
- Noise and pixel mosaic live in the picture layer in preview and exports alike.

## Review Focus

- Flat single-colour picture: no circles, no crash.
- `& < > "` in corner text: valid SVG.
- Min radius above max radius: treated as a range either way round.
- Unreadable file: message shown, current picture kept.
- Partly transparent picture: palette background shows through.

## Tasks

- [x] **1. Core logic.** `src/core.js`, `test/core.test.js`.
  `analyse(rgba,w,h,block)`, `placePoints(blocks,settings)`, `connect(points,maxDistance)`,
  `chain(w,h,settings)`, `intersections(a,b)`, `buildScene(w,h,settings,points,zones)`,
  `randomize(settings,rng)`, `defaults()`. Tests first.
- [x] **2. Rendering.** `src/render.js`, `test/render.test.js`. `paint(ctx,scene)`,
  `toSVG(scene,w,h,pictureDataUrl)`, `mosaic(...)`, `grain(...)`. Tests for escaping, groups, element cap.
- [x] **3. App.** `main.js`, `preload.js`, `src/index.html`, `src/style.css`, `src/app.js`.
  Open/drop/paste, controls, zones, randomize, Save As, Open in PhotoCraft. Checked by driving the real app.
- [x] **4. Package.** electron-builder portable `.exe`, README. Run the `.exe`; open an exported SVG with PhotoCraft.

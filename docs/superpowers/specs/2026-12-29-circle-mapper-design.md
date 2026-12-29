# Local circle-map generator: design

Status: approved 2026-12-29, as an Electron desktop app for Windows

## Intent

A local tool that does the job of https://brand-generator.stoyanov.works/: turn a
picture into a brand-style composition of detected points, circles, coordinates and
connecting lines. The result can be taken into PhotoCraft for further editing.

Requested: a local tool that does the job; the standalone approach (option 1);
loading a picture directly from a local file. Everything else below is a proposal.

## Goals

- A Windows desktop app in its own window, shipped as one portable `.exe`. No installer,
  server, account or network.
- Loads a local picture by the Windows Open dialog, drag and drop, or paste. Accepts what
  Electron can decode: PNG, JPEG, WebP, AVIF, GIF (first frame), BMP, SVG.
  An unreadable file shows a message and leaves the current picture in place.
- Live preview with the site's controls:
  - Image: replace, opacity
  - Pixelate: click to place zones, pixel size, zone size, outline, undo, clear
  - Frame text: four corner texts, size
  - Crosshair: on/off, frame size, dash, stroke, star size and points
  - Chain: on/off, count, angle, base radius, ratio, intersections, marker size
  - Detection: combined/contrast/bright/dark, block size, threshold, max circles,
    min distance
  - Shapes: circle/square, min/max radius, stroke, seed, label size, overlay opacity
  - Connections: max distance, line weight
  - Palette, artboard size, noise amount
- Randomize All changes the settings but keeps the picture, corner texts, pixel
  zones, artboard size and chain settings.
- Exports PNG at full artboard size, and SVG for PhotoCraft, through the Save As dialog.
- An Open in PhotoCraft button that exports the SVG and launches PhotoCraft with it,
  included only if it tests well.

## Non-goals

- Live connection to PhotoCraft, or a PhotoCraft Filter-menu plug-in.
- Opening PSD or PhotoCraft files directly; export those to PNG first.
- The site's preset photos, noise image, name, branding or source code. The code is
  written fresh, and noise is generated. "Randomize All + Image" is dropped, as there
  are no preset photos.

## Failure looks like

- The preview and the exports disagree.
- The picture leaves the computer.
- The SVG opens in PhotoCraft as one flat image instead of editable shapes.

## Approaches considered

1. **Standalone local tool with PNG/SVG export (picked).** Does the whole job and does
   not depend on PhotoCraft's internals. Files are moved between the apps by hand.
2. Same tool connected to PhotoCraft's control channel. Smoother, but needs a helper
   program and can break as PhotoCraft changes. Can be added later.
3. PhotoCraft WebAssembly plug-in. ABI v1 passes separate bands of pixels, so global
   ranking is not possible, and it has no text fields, buttons or canvas clicks.

App shell: Electron (picked) over a plain HTML page, which is not a real app, and over
Tauri, which makes a smaller app but needs Rust and C++ build tools. The cost is size.

## How it is built

Electron, with plain HTML, CSS and JavaScript in the window and no UI framework.
electron-builder makes the portable, unsigned `.exe`.

- `main.js`: window, Open and Save As dialogs, file reading and writing, launching
  PhotoCraft. The window has no direct file or Node access, and network requests are blocked.
- `preload.js`: the few named functions the window may call.

- `core.js`: pure logic. Picture analysis, circle placement, connections, chain, and a
  single list of drawing items (circles, lines, text) for the artboard.
- `render.js`: draws that list to canvas, or writes it as SVG. Sharing one list keeps
  the preview and exports the same.
- `app.js`: controls, picture loading, zones, randomize, downloads.

Detection: crop the picture to fill the artboard, split it into blocks, score each by
brightness and/or contrast, then place circles from the strongest block down, respecting
threshold, minimum distance and maximum count. The same seed gives the same result.

SVG: the picture, pixel zones and noise are one embedded image at the bottom. Shapes,
lines and labels are separate vector elements above it, in named groups.

Fonts: a system sans-serif, since the site's font is not ours to bundle.

## Verification

- Automated tests (Node's built-in runner) for detection, spacing, count limit, seed
  repeatability, connections, chain geometry and SVG text escaping.
- Manual check in the running app and the packaged `.exe`: load by all three methods, each control, both exports.
- **Early risk check, done 2026-12-29 with PhotoCraft 0.23.1:** an exported SVG opens as
  separate shape layers in named groups. Text becomes editable outlines, not live type.
  Above 2,000 elements PhotoCraft flattens the drawing, so all connecting lines are one
  shape and the app allows at most 300 points.

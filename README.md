<h1 align="center">Point Mapper</h1>

<p align="center">
  <b>Turn any picture into a map of circles, coordinates and connecting lines.</b><br>
  A free, offline Windows app that exports PNG, and SVG that opens in PhotoCraft as editable shapes.
</p>

<p align="center">
  <a href="https://github.com/Alcatraz1337/point-mapper/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Alcatraz1337/point-mapper?style=flat-square&color=ff7a3d"></a>
  <img alt="Platform: Windows x64" src="https://img.shields.io/badge/platform-Windows%20x64-3b3f43?style=flat-square">
  <img alt="Works offline" src="https://img.shields.io/badge/network-none%20needed-3b3f43?style=flat-square">
  <img alt="Built with Electron" src="https://img.shields.io/badge/built%20with-Electron-3b3f43?style=flat-square">
</p>

<p align="center">
  <a href="https://github.com/Alcatraz1337/point-mapper/releases/latest"><b>Download for Windows</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#using-it-with-photocraft">PhotoCraft</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#development">Development</a>
</p>

![The Point Mapper window: controls on the left, and The Great Wave covered in circles, coordinates and connecting lines on the right](docs/images/app.jpg)

## One picture, different settings

| Signal orange | Ink on paper | Phosphor green |
|:---:|:---:|:---:|
| ![Orange squares linked by lines over the wave](docs/images/example-signal.jpg) | ![Black circles over a pale version of the wave](docs/images/example-ink.jpg) | ![A green network of circles over a darkened wave](docs/images/example-phosphor.jpg) |
| Square points, looking for contrast | Circles, looking for dark areas | Circles, looking for bright areas |

## Features

- **Finds the interesting spots for you.** Points land where the picture has the most contrast, light or shadow.
- **Live preview.** Every control redraws the artboard as you move it.
- **Exact values.** Click the number beside any slider and type.
- **Randomize all.** Get a new look in one click, without losing your picture, text or layout.
- **Pixel zones.** Click the artboard to pixelate parts of the picture.
- **Repeatable.** The same picture and settings always place the same points.
- **Editable export.** Circles, points and labels stay separate shapes in PhotoCraft.
- **Private.** The app blocks its own network access, so your pictures stay on your computer.

## Quick start

1. Download `PointMapper-1.0.0.exe` from the [latest release](https://github.com/Alcatraz1337/point-mapper/releases/latest) and double-click it. There is nothing to install.
2. Press **Open picture**, drop a picture on the window, or paste one.
3. Move the sliders, or press **Randomize all** until something catches your eye.
4. Press **Save PNG**, **Save SVG** or **Open in PhotoCraft**.

> [!NOTE]
> The app isn't code-signed, so Windows may warn about an unknown publisher the first time you run it.

**Pictures it opens:** PNG, JPEG, WebP, AVIF, GIF (first frame), BMP and SVG. PSD and PhotoCraft files need exporting to PNG first.

## Controls

| Section | What you can change |
|---|---|
| **Picture** | Opacity over the palette's background colour |
| **Artboard** | Portrait 1200 × 1600, Square 1080 × 1080, Landscape 1920 × 1080, Story 1080 × 1920, Poster 1400 × 2000 |
| **Palette** | Bone on black, Ink on paper, Signal orange, Cobalt on white, Phosphor green |
| **Detection** | What to look for, block size, threshold, most points, spacing |
| **Points** | Circle or square, smallest and largest size, outline, size seed, label size, overlay opacity |
| **Connections** | How far lines reach, and their weight |
| **Circle chain** | Number of circles, angle, centre radius, size ratio, crossing marks |
| **Crosshair** | Frame size, dash, line, and the star in the middle |
| **Pixel zones** | Pixel size, zone size, outline, undo and clear |
| **Frame text** | A line of text in each corner, and its size |
| **Noise** | Amount of film grain |

**Randomize all** leaves the picture, artboard size, frame text, pixel zones and circle chain as they are.

### Keyboard

| Key | Action |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>O</kbd> | Open a picture |
| <kbd>Ctrl</kbd> + <kbd>V</kbd> | Paste a picture |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | Save PNG |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Save SVG |
| <kbd>Ctrl</kbd> + <kbd>E</kbd> | Open in PhotoCraft |

While typing a slider value:

| Key | Action |
|---|---|
| <kbd>Enter</kbd> or <kbd>Tab</kbd> | Apply |
| <kbd>Esc</kbd> | Cancel |
| <kbd>↑</kbd> <kbd>↓</kbd> | One step up or down; ten with <kbd>Shift</kbd> |

### Tips

- Light lines fade on pale pictures. Lower the picture's opacity, or use a dark-ink palette such as Ink on paper.
- Too crowded? Raise **Spacing** or **Threshold** before lowering **Most points**.
- Set **Reach** to 0 to remove the connecting lines.
- Like the layout but not the sizes? Change only **Size seed**.

## Using it with PhotoCraft

[PhotoCraft](https://github.com/storytold/photocraft) is an open-source image editor. **Open in PhotoCraft** looks for it in the usual install folders, and asks you to find `photocraft.exe` if it isn't there.

![The exported drawing open in PhotoCraft, with the Layers panel listing Frame text, Point labels, Points, Connections, Chain, Crosshair and Picture](docs/images/photocraft-layers.jpg)

| Part | In PhotoCraft |
|---|---|
| Points, circle chain, crosshair | Separate shape layers in named groups |
| Labels and frame text | Outlines you can reshape, but not retype |
| Connecting lines | One shape layer |
| Picture, noise and pixelated areas | One pixel layer |

The lines are combined because PhotoCraft flattens an SVG with more than 2,000 elements. Tested with PhotoCraft 0.23.1.

## How it works

1. The picture is cropped to fill the artboard and split into blocks.
2. Each block is scored by its contrast, its brightness, or both.
3. Starting from the strongest block, points are placed until the limit is reached, skipping any that are too close to another.
4. Stronger spots get larger shapes, with some variation from the size seed.
5. Points within reach of each other are connected.

The preview, PNG and SVG are all drawn from the same list of shapes, which keeps them in step.

## Development

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```sh
git clone https://github.com/Alcatraz1337/point-mapper.git
cd point-mapper
npm install
npm start        # run the app
npm test         # run the logic tests
npm run dist     # build dist/PointMapper-<version>.exe
```

| File | What it does |
|---|---|
| `main.js` | Window, menus, file dialogs, launching PhotoCraft |
| `preload.js` | The few functions the window is allowed to call |
| `src/core.js` | Analysis, point placement and the list of shapes |
| `src/render.js` | Canvas drawing, SVG writing, pixelation and grain |
| `src/app.js` | Controls, picture loading and exports |
| `test/` | Tests for the logic and the SVG output |

The app has no runtime dependencies besides Electron. The [design notes](docs/superpowers/specs/2026-12-29-circle-mapper-design.md) explain the choices behind it.

## Credits

- Inspired by Yordan Stoyanov's [Brand Asset Generator](https://brand-generator.stoyanov.works/). Point Mapper is a separate implementation and includes none of its code, images or fonts.
- Artwork in the screenshots: *The Great Wave off Kanagawa*, Katsushika Hokusai, c. 1831, public domain.
- Point Mapper is not affiliated with PhotoCraft or its authors.

## License

No license has been chosen yet, so the usual copyright rules apply to the code for now.

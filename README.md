<h1 align="center">Point Mapper</h1>

<p align="center">
  <b>Turn any picture into a map of circles, coordinates and connecting lines, or tear it up with motion blur, speed lines and glitches.</b><br>
  A free, offline Windows app that exports PNG, looping video, and SVG that opens in PhotoCraft as editable shapes.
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
| ![Orange squares joined into a triangle mesh over the wave](docs/images/example-signal.jpg) | ![Black circles over a pale version of the wave](docs/images/example-ink.jpg) | ![Green circles joined by a branching tree over a darkened wave](docs/images/example-phosphor.jpg) |
| **Triangles** between points, labelled by rank | **Constellation** lines, labelled by brightness | A **tree** joining bright areas, labelled by colour code |

## Five aggressive looks, ready to use

![The wave in five styles: cold blue motion blur, orange lines bursting from the edges, a black and white dot screen with warning stripes, an acid green glitch, and a hot smear with contour lines](docs/images/looks.jpg)

Choose one under **Saved looks → Ready-made**: Cold drag, Signal burst, Warning label, Acid breakdown or Heat contour. Then change anything you like.

## It moves, too

<p align="center"><img src="docs/images/animation.gif" width="480" alt="Points appearing on the wave, a triangle mesh drawing itself between them, then fading out"></p>

Press **Play** to watch the drawing build itself, and **Save video** to export it as a seamless loop.

## Features

- **Finds the interesting spots for you.** Points land where the picture has the most contrast, light or shadow.
- **Five ways to connect them.** Everything within reach, a triangle mesh, a constellation, a branching tree, or each point's nearest two.
- **Motion blur with a sharp centre.** Drag the picture one way, along its own edges, or out from a point, like a slow-shutter photo with flash.
- **Lines from the edges.** Speed lines, bursts, spikes or contours that start where the picture has edges.
- **Industrial graphics.** Warning stripes, target brackets, rulers, a barcode and a big headline.
- **Film and glitch effects.** Cold, ember and acid colour, film glow, pixel sorting, slices, colour split and halftone.
- **Labels that measure the picture.** Show position, colour code, brightness, rank, or your own mix.
- **Your colours.** Pick your own line and background colours, or tint each point from the picture.
- **Live preview.** Every control redraws the artboard as you move it.
- **Animation.** Save a looping MP4 or WebM of the drawing building itself.
- **Saved looks.** Name a set of settings and use it on any picture.
- **Undo everything.** Step back through every change, including Randomize all.
- **Tidy labels.** Labels move aside so they don't cover each other.
- **Print sizes.** Export PNGs for A4, A3 or A2 at 300 DPI, or just the overlay on a transparent background.
- **Exact values.** Click the number beside any slider and type.
- **Randomize all.** Get a new look in one click, and lock the sections you want to keep.
- **Pixel zones.** Click the artboard to pixelate parts of the picture.
- **Repeatable.** The same picture and settings always place the same points.
- **Editable export.** Circles, points and labels stay separate shapes in PhotoCraft.
- **Private.** The app blocks its own network access, so your pictures stay on your computer.

## Quick start

1. Download the `.exe` from the [latest release](https://github.com/Alcatraz1337/point-mapper/releases/latest) and double-click it. There is nothing to install.
2. Press **Open picture**, drop a picture on the window, or paste one.
3. Move the sliders, or press **Randomize all** until something catches your eye.
4. Press **Save PNG**, **Save SVG**, **Save video** or **Open in PhotoCraft**.

> [!NOTE]
> The app isn't code-signed, so Windows may warn about an unknown publisher the first time you run it.

**Pictures it opens:** PNG, JPEG, WebP, AVIF, GIF (first frame), BMP and SVG. PSD and PhotoCraft files need exporting to PNG first.

## Controls

| Section | What you can change |
|---|---|
| **Picture** | Opacity over the palette's background colour |
| **Artboard** | Portrait 1200 × 1600, Square 1080 × 1080, Landscape 1920 × 1080, Story 1080 × 1920, Poster 1400 × 2000 |
| **Palette** | Bone on black, Ink on paper, Signal orange, Cobalt on white, Phosphor green, or custom colours; points in the line colour or tinted from the picture |
| **Motion blur** | Style, length, direction, how much stays sharp and where, light trails |
| **Edge lines** | Style, number, length, direction, edge strength, weight, colour |
| **Film colour** | Colour treatment, hard contrast, film glow |
| **Glitch** | Pixel sort, slices, colour split, halftone dots, seed |
| **Industrial graphics** | Accent colour, warning stripes, target brackets, rulers, barcode, headline |
| **Detection** | What to look for, block size, threshold, most points, spacing |
| **Points** | Circle or square, smallest and largest size, outline, size seed, label type and size, tidy labels, overlay opacity |
| **Connections** | Style, how far lines reach (for *All within reach*), and their weight |
| **Circle chain** | Number of circles, angle, centre radius, size ratio, crossing marks |
| **Crosshair** | Frame size, dash, line, and the star in the middle |
| **Pixel zones** | Pixel size, zone size, outline, remove last and clear |
| **Frame text** | A line of text in each corner, and its size |
| **Noise** | Amount of film grain |
| **Export** | Include the picture or not, PNG size, video length and type |

**Randomize all** skips every section with a closed padlock. Artboard, film colour, glitch, industrial graphics, circle chain and pixel zones start locked; click a padlock to change that. Your picture, frame text and export settings are never randomized. It also keeps custom colours, a custom label, and anything whose style is set to None.

### Saved looks

Type a name and press **Save look**. Choosing a look later changes everything except the picture, your pixel zones and the export settings. Looks are kept in `%APPDATA%\Point Mapper\looks.json`, which you can copy to another computer.

Ready-made looks keep your artboard, frame text, headline and export settings.

### Motion blur

| Style | What it does | Known as |
|---|---|---|
| **Drag** | Smears the picture in one direction | Motion blur, dragging the shutter |
| **Flow** | Smears along the picture's own edges, for a liquid look | Line integral convolution |
| **Zoom** | Smears outwards from the centre | Zoom or radial blur |

**Keep sharp** mixes the clear picture back in around the centre, as a flash does at the end of a long exposure (rear-curtain sync). **Light trails** pulls streaks of light out of bright edges. Directions are in degrees: 0 is right, 90 is up.

### Edge lines

| Style | What it draws |
|---|---|
| **Speed lines** | Every line goes the same way |
| **Burst from the centre** | Lines shoot away from the motion blur's centre |
| **Spikes off the edge** | Lines stand straight out from each edge, towards the darker side |
| **Contours along the edge** | Lines trace the edges |

Edges are found on the original picture, so blurring doesn't move the lines. In SVG they are shapes, not pixels.

### Line styles

| Style | What it draws |
|---|---|
| **All within reach** | A line between every pair closer than **Reach** |
| **Triangles** | A mesh of triangles with no crossing lines |
| **Constellation** | A lighter version of the mesh, joining only clear neighbours |
| **Tree** | The shortest set of lines that joins every point |
| **Nearest two** | Each point to its two closest |

### Labels

| Label | Example | Meaning |
|---|---|---|
| **Position** | `412,88` | Pixels from the artboard's top left |
| **Colour code** | `#C8A15A` | Average colour of the area around the point |
| **Brightness** | `L 72%` | Average brightness of that area |
| **Rank** | `014` | Order of strength, starting at 001 |
| **Custom** | `014 / #C8A15A` | Your own text, using `{x}` `{y}` `{hex}` `{light}` `{rank}` |

Colours and brightness are measured on the picture itself, before opacity, noise, pixel zones and picture effects.

**Tidy labels** tries eight spots around each point, strongest point first, and leaves out a label that fits nowhere. Turn it off to show every label.

### Exports

| Export | Notes |
|---|---|
| **PNG** | Artboard size, 2 ×, 4 ×, or A4, A3 or A2 at 300 DPI. Print sizes fit inside the page. Lines and text are redrawn sharply; the picture can't gain detail it doesn't have. With motion blur, film colour or glitch on, the picture is made at artboard size and enlarged. |
| **SVG** | Always artboard size, since shapes scale cleanly |
| **Video** | One loop of 2 to 20 seconds at artboard size, 30 frames a second, as MP4 (H.264) or WebM (VP9). No sound. |

Turn off **Include the picture** to get only the overlay, on a transparent background, in PNG and SVG. Video always includes the picture.

### Keyboard

| Key | Action |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>O</kbd> | Open a picture |
| <kbd>Ctrl</kbd> + <kbd>V</kbd> | Paste a picture |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | Save PNG |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Save SVG |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>V</kbd> | Save or cancel video |
| <kbd>Ctrl</kbd> + <kbd>E</kbd> | Open in PhotoCraft |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> | Undo |
| <kbd>Ctrl</kbd> + <kbd>Y</kbd> | Redo |
| <kbd>Ctrl</kbd> + <kbd>P</kbd> | Play or stop the animation |

While typing a slider value:

| Key | Action |
|---|---|
| <kbd>Enter</kbd> or <kbd>Tab</kbd> | Apply |
| <kbd>Esc</kbd> | Cancel |
| <kbd>↑</kbd> <kbd>↓</kbd> | One step up or down; ten with <kbd>Shift</kbd> |

### Tips

- Light lines fade on pale pictures. Lower the picture's opacity, or use a dark-ink palette such as Ink on paper.
- Too crowded? Raise **Spacing** or **Threshold** before lowering **Most points**.
- Set the line **Style** to None to remove the connecting lines.
- Like the layout but not the sizes? Change only **Size seed**.

## Using it with PhotoCraft

[PhotoCraft](https://github.com/storytold/photocraft) is an open-source image editor. **Open in PhotoCraft** looks for it in the usual install folders, and asks you to find `photocraft.exe` if it isn't there.

![The exported drawing open in PhotoCraft, with the Layers panel listing Frame text, Point labels, Points, Connections, Chain, Crosshair and Picture](docs/images/photocraft-layers.jpg)

| Part | In PhotoCraft |
|---|---|
| Points, circle chain, crosshair | Separate shape layers in named groups |
| Labels and frame text | Outlines you can reshape, but not retype |
| Connecting lines | One shape layer |
| Edge lines | Three shape layers, from strong to faint |
| Warning stripes, brackets, rulers, barcode | Shape layers |
| Headline | Outlines |
| Picture, with its blur, colour, glitch, noise and pixelated areas | One pixel layer |

The lines are combined because PhotoCraft flattens an SVG with more than 2,000 elements. Tested with PhotoCraft 0.23.1.

## How it works

1. The picture is cropped to fill the artboard and split into blocks.
2. Each block is scored by its contrast, its brightness, or both.
3. Starting from the strongest block, points are placed until the limit is reached, skipping any that are too close to another.
4. Stronger spots get larger shapes, with some variation from the size seed.
5. Points are connected in the chosen style: by distance, or as a Delaunay mesh, Gabriel graph, minimum spanning tree or nearest neighbours.

The preview, PNG, SVG and video are all drawn from the same list of shapes, which keeps them in step.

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
| `src/effects.js` | Motion blur, film colour and glitch effects |
| `src/render.js` | Canvas drawing, SVG writing, pixelation and grain |
| `src/app.js` | Controls, picture loading and exports |
| `src/vendor/` | Mediabunny, which writes the video files |
| `test/` | Tests for the logic and the SVG output |

Besides Electron, the app bundles one library: [Mediabunny](https://github.com/Vanilagy/mediabunny) 1.66.8, unmodified, under the [MPL-2.0](src/vendor/mediabunny.LICENSE.txt). The [design notes](docs/superpowers/specs/2026-12-29-circle-mapper-design.md) explain the choices behind it.

## Credits

- Inspired by Yordan Stoyanov's [Brand Asset Generator](https://brand-generator.stoyanov.works/). Point Mapper is a separate implementation and includes none of its code, images or fonts.
- Artwork in the screenshots: *The Great Wave off Kanagawa*, Katsushika Hokusai, c. 1831, public domain.
- Point Mapper is not affiliated with PhotoCraft or its authors.

## License

No license has been chosen yet, so the usual copyright rules apply to Point Mapper's own code for now. Mediabunny keeps its own license.

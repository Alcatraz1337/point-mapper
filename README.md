# Point Mapper

A Windows app that turns a picture into a map of circles, coordinates and connecting
lines, and exports it as PNG or as an SVG that PhotoCraft opens as editable shapes.
It runs offline: network requests are blocked and pictures stay on your computer.

## Download

Get `PointMapper-1.0.0.exe` from the [latest release](https://github.com/Alcatraz1337/point-mapper/releases/latest)
and double-click it. There is nothing to install.

## Use

1. Open a picture (Ctrl+O), drop one on the window, or paste one.
2. Adjust the controls (click a slider's number to type a value: Enter applies, Esc cancels,
   the up and down arrows step, Shift makes bigger steps), or press **Randomize all**. That keeps your picture, artboard
   size, corner text, pixel zones and circle chain.
3. Click the artboard to add pixelated zones.
4. **Save PNG**, **Save SVG**, or **Open in PhotoCraft**.

PhotoCraft files and PSDs can't be loaded directly; export them to PNG first.
In PhotoCraft, text arrives as editable outlines rather than live type, all connecting
lines are one shape, and noise and pixel zones are part of the picture layer.

## Develop

    npm install
    npm start        # run the app
    npm test         # logic tests
    npm run dist     # build dist/PointMapper-<version>.exe

The `.exe` is not code-signed, so Windows may warn about an unknown publisher.

Inspired by Yordan Stoyanov's Brand Asset Generator
(https://brand-generator.stoyanov.works/). This is a separate implementation and
includes none of its code, images or fonts.

# Canvas research prototypes

Throwaway code behind `docs/canvas-research.md`. Not part of the app.

- `render.js`, `ini.js`: draw a skin `.ini` with plain Canvas 2D
- `editor.js`, `index.html`: own selection, handles, snapping, text editing, undo
- `natives.js`, `hosts.js`: the same skin with Fabric, Konva and SVG
- `calibration/`: test skin to screenshot in real Rainmeter

Start `npm run dev`, then open
http://localhost:1420/prototypes/canvas-research/index.html, or run:

- `node editor-vs-export.mjs`: what the editor shows against what it exports
- `node fonts.mjs`: Fabric's text height against each bundled font
- `node calibration.mjs`: redraw `calibration/expected.png`
- `node compare.mjs <folder>`: all six ways, handles, touch. The folder needs
  `npm i konva@10.14.0 fabric@7.4.0`

The `.mjs` scripts need Playwright. Pictures go to `shots/`.

`editor-vs-export.mjs` was written for commit 1c8dda0. It loads images the way the
Windows app did then, so its image and rotator cases don't run on later code.

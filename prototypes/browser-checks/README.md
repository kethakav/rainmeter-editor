# Browser checks

Scripts that drive the running editor in Chromium. Not part of `npm test`.
They need Playwright (`require("playwright")`), and `npm run dev` running.
Pictures go to `shots/`.

- `match.cjs`: draws each layer type on the canvas and from its exported INI
  (with `../canvas-research/render.js`) and counts differing pixels. Turned
  images may differ a little: see `docs/decisions.md`. Also touch and pinch.
- `stage.cjs`: adding, dragging, resizing, text editing, undo, old project
  files. Prints `ALL OK` or what failed.

They click by position and label, so a changed layout can make them fail.

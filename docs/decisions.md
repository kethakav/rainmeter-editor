# Design decisions

Why things are built the way they are, for choices that look odd or easy to
"simplify" later. `CHANGELOG.md` says **when** something changed; this file
says **why**.

Add an entry in the same commit as the change when a choice isn't obvious from
the code: what was decided, why, and what would break if it were undone.
Newest first. If a decision is reversed, edit its entry instead of deleting it.

## The look is rebuilt from the website's pictures

`src/index.css`, `tailwind.config.js`, `src/components`. The first restyled
version was never pushed, so sizes and colors were measured from the pictures in
the website's repository (`src/assets/shots/editor*`, `step-*`): a 1364x772 window,
12px around the panels, 36px fields, 32px buttons, 48px bars.
Corners are the app's own, see below.

- **The canvas fills the window and the panels float over it.** `CanvasRenderer`
  measures the free part between them and passes it to `Stage.resize`; fitting
  and zooming use that part, never the canvas size.
- **The interface font is named "Editor UI"** in CSS, not "Instrument Sans".
  Fonts that users import are added to the same page by their own name, so a
  user's Instrument Sans Bold would otherwise change the interface.
- **`src/components/ui` was edited by hand** for shapes and colors. Updating a
  component with the shadcn tool would undo that.
- **Bigger controls depend on the pointer (`touch:`), not on the width**, so a
  narrow window on a PC stays compact and a tablet doesn't.
- **Corners follow one rule, not the pictures**, which mix pills with corners of
  10, 12 and 16px. What floats has 14px (`rounded-panel`), every control inside
  it 8px (`rounded-lg`), menus 12px, and a part inside a control 6px. A bar's 5px
  padding makes its corners run parallel to its buttons'. Only what is round by
  nature is a circle: color swatches and slider knobs.
- **The bottom bars no longer follow the pictures.** Tools are centered and zoom
  is in the corner, so what adds things is apart from what moves the view. This
  depends on the free part's width (a container query), not the window's: from
  46rem the zoom bar fits beside centered tools, also with touch sizes. Below
  that they are a centered pair, which wraps on phones.

## One build for the app and the browser, chosen at startup

`src/platform/index.ts`. `platform` is loaded with a dynamic import depending on
whether Tauri is present, instead of building two apps with aliases. The desktop
build therefore also contains the (small, never loaded) browser code, but
`npm run dev`, the production build in a browser and the Windows app all run the
same shared code, and each side downloads only its own. `platform` is unset until
`initPlatform()` resolves, so read it inside functions, never at module level.
`build:web` exists only for what a public site needs: relative URLs and no
unlicensed fonts.

## Browser images are keys into a store, not data URLs on the layers

`src/platform/browser/imageStore.ts`. A layer's `imageSrc` is a short key such as
`image:mya1-x7`; the bytes exist once in memory. Undo keeps up to 100 whole
snapshots and autosave writes one after every edit, so image data inside a
snapshot would be copied each time. Data is added to the project only when it is
written to a file (`embedImages`). Images are never dropped from memory during a
session, because an undo step may still refer to them.

## Images inside the project file didn't need a new format version

`images` is optional and `imageSrc` may now be a key of it. That could count as
re-meaning a field, but no released version could open projects yet (0.3.1 has no
Save Project), so no older app will meet such a file.

## Browser images are always exported as PNG

The INI refers to images as `<index>.png`, so other formats are converted when
picked. PNGs are kept byte for byte.

## Autosave stores what undo recorded

`autosave.ts` writes `getRecordedState()` instead of taking its own snapshot:
taking one with a multi-selection dissolves and rebuilds the selection (see
below). IndexedDB is compared with the images it holds _now_, in the same
transaction, because another tab may have replaced them. A project restored with
unsaved changes counts as unsaved until the next save.

## The `.rmskin` format follows Rainmeter's source

`skinPackage.ts`. Checked against `DialogInstall::ReadPackage` and
`DialogPackage::CreatePackage` in rainmeter/rainmeter (`Library/`), not only the
manual: the 16-byte footer must hold the exact zip size, `RMSKIN.ini` must be at
the root. `RMSKIN.ini` is UTF-16 so names with accents work in every version.

## The canvas is our own code, without a drawing library

`src/canvas/Stage.ts`, `handles.ts` and `src/meters`. Until 0.3.1 the editor used
Fabric.js, whose objects were also the layer data, the saved project and what the
exporter read. Fabric's rules differ from Rainmeter's (text height, origin at the
center, resizing by stretching), so what the editor showed and what it exported
drifted apart. `docs/canvas-research.md` compares the alternatives.

- **Layers are plain data** (`layer.meter`), shaped like Rainmeter's meters and
  relative to the skin's top-left corner. Drawing, export and saving all read it.
- **Meters are replaced, never modified**, so React and undo can compare
  references.
- **Positions and sizes are whole pixels** when dragged, because Rainmeter cuts
  fractions off. The panels accept fractions; the exporter rounds them.
- **Text is measured with the font's own ascent and descent**, as DirectWrite
  does, including fractions: Chrome rounds them, so `layoutText` measures the font
  at 1000px and scales down. Baselines of upright text are then rounded to whole
  pixels, those of turned text aren't. Matches Rainmeter 4.5.28.
- **Text is stored with Rainmeter's turning point but turned around its middle.**
  Rainmeter turns a String around its X/Y, so that is what the layer holds and the
  exporter writes. Turning in the editor also moves X/Y (`turnAroundMiddle`) to keep
  the middle still, so a turned text's X/Y change with its angle. X is the text's
  left, middle or right depending on its alignment, so `frame.x` and `meter.x`
  differ: move text by changing `meter.x`, never by setting it to `frame.x`.
- **Text is edited in a real text field** laid over the canvas, which brings
  selection, phone keyboards and input methods for free.

Write drawing code from Rainmeter's manual and screenshots, not from its source:
Rainmeter is GPL v2 and this editor is MIT.

## Rotators scale as a whole, and images turn by matrix

`SkinIniBuilder.ts`. Rainmeter never resizes a Rotator's picture, so `#Scale#` on
W and H would grow the box and not the needle. Rotators are written unscaled with
`TransformationMatrix=#Scale#; 0; 0; #Scale#; 0; 0`.

Turned images use a matrix too. `ImageRotate` turns a picture before fitting it
into whole-pixel W and H, which distorts stretched pictures and puts others up to
half a pixel off. The matrix's last two numbers are lengths that depend on
`#Scale#`, but Rainmeter 4.5.28 doesn't calculate reliably inside a matrix: with
`(254 * #Scale#)` there, the picture lands somewhere else. So two `Calc` measures
calculate them and the matrix reads those, which needs `DynamicVariables=1`.
`UpdateDivider=-1` makes Rainmeter do this only once; changing the scale
refreshes the skin.

## Hidden layers aren't exported

`buildSkinIni` skips them, with their measures, fonts and images: what the canvas
shows is what the skin has. Rainmeter's `Hidden=1` would keep them in the skin for
actions that show and hide meters. When the editor gets actions, that needs a
setting of its own.

## Undo/redo stores whole-project snapshots, recorded after interactions

`undoRedo.ts` + `History.ts`. Each step is the JSON from `getProjectSnapshot()`,
restored with `loadProject(..., { isUndoStep: true })`. A step is recorded 300 ms
after the last `pointerup`/`keyup`/`change` on the page or layer-list change, and
only if the snapshot differs, so a drag or a burst of typing becomes one step. An
undo step keeps the saved baseline, so undoing back to the saved state clears the
unsaved-changes warning.

## Closing the window always works, even if the unsaved-changes check fails

`installCloseGuard` in `src/platform/tauri/index.ts`. Once a close-requested listener exists, Tauri no longer
closes the window itself: the page has to (which needs the
`core:window:allow-destroy` permission). If the check or the dialog throws, the
handler lets the close go ahead, so a bug can never leave the user unable to
quit. The listener is installed in `main.tsx`, outside React, so StrictMode's
double effects don't register it twice.

## Unsaved changes are detected by comparing snapshots, not with a dirty flag

`LayerManager.hasUnsavedChanges()` compares the current state's JSON with that of
the last save/load. The warning also clears itself when a change is undone by
hand. It only runs when needed (before opening a project or closing).

## Images are saved by path, not embedded

In the Windows app. The project stores `imageSrc` (absolute path), like the rest
of the editor and the INI export. The browser has no paths, so it does embed
them (above). Embedding image data would make files large and need a second
loading path. The cost: projects don't survive moving images or changing
machines (see `docs/project-format.md`, Limits).

## Pure logic stays out of Tauri modules (`SkinIniBuilder`, `ProjectSerializer`)

INI generation and project serialization import nothing from Tauri or the
filesystem; `ExportToINI.ts` and `ProjectIO.ts` do the I/O through `platform`. That keeps them
testable with Vitest, like `src/meters` and `src/canvas/handles.ts`, which get
their canvas and images passed in.

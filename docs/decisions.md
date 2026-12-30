# Design decisions

Why things are built the way they are, for choices that look odd or easy to
"simplify" later. `CHANGELOG.md` says **when** something changed; this file
says **why**.

Add an entry in the same commit as the change when a choice isn't obvious from
the code: what was decided, why, and what would break if it were undone.
Newest first. If a decision is reversed, edit its entry instead of deleting it.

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

## The project format stays at version 1 with images inside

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

## Undo/redo stores whole-project snapshots, recorded after interactions

`undoRedo.ts` + `History.ts`. Each step is the JSON from
`getProjectSnapshot()`, restored with `loadProject(..., { isUndoStep: true })`.
There are no per-action commands, because the property panels change Fabric
objects directly and fire no LayerManager events: commands would miss most
edits. A step is recorded 300 ms after the last `pointerup`/`keyup`/`change`
on the page or layer-list change, and only if the snapshot differs, so a drag
or a burst of typing becomes one step. It never records on canvas renders:
taking a snapshot with a multi-selection dissolves and rebuilds the selection,
which renders, which would record again in a loop. For the same reason
background captures skip while a multi-selection is active; undo/redo capture
it right before stepping. An undo step keeps the saved baseline, so undoing
back to the saved state clears the unsaved-changes warning. After a restore the
rebuilt state is re-serialized into the history, so tiny number differences
from Fabric don't count as a new edit and wipe the redo steps. Restores rebuild
every object, which is fine for skin-sized projects; if projects get large,
diff the snapshots instead.

## Text layers are anchored top-left, and older ones are converted on load

`LayerManager.addTextLayer` and `anchorTopLeft` (used by `loadProject`). The
exporter writes `left`/`top` as Rainmeter's X/Y, which for left-aligned text is
the top-left corner and the point `Angle` turns around. Fabric 7's default
center origin exported text half its size too far right and down. Projects saved
before the fix hold a center origin; loading re-anchors them so they stay where
the editor showed them, and their exported X/Y become right. Removing the
conversion makes those projects export wrong again.

## Meters get their own data and drawing, one type at a time

`src/meters`. Each layer type moves from "Fabric object is the data" to our own
Rainmeter-shaped data with our own drawing, hosted in a Fabric object that only
selects and drags (`docs/canvas-research.md` says why). Bars are first; the
other types still use Fabric objects, so the serializer and exporter handle both
(`meter` or `object`) until the last one has moved.

`BarObject` keeps position and size in Fabric's `left`/`top`/`width`/`height`
and builds `meter` from them on read. Fabric changes those fields while
dragging, so a second copy would drift. It sets a top-left origin because Fabric
7 defaults to center and Rainmeter's X/Y is the top-left corner.

Bar positions stay in canvas coordinates, like every other layer and the skin
background; the exporter subtracts the background's position. The exporter
rounds them, because Rainmeter cuts fractions off.

## Closing the window always works, even if the unsaved-changes check fails

`installCloseGuard` in `src/platform/tauri/index.ts`. Once a close-requested listener exists, Tauri no longer
closes the window itself: the page has to (which needs the
`core:window:allow-destroy` permission). If the check or the dialog throws, the
handler lets the close go ahead, so a bug can never leave the user unable to
quit. The listener is installed in `main.tsx`, outside React, so StrictMode's
double effects don't register it twice.

## Unsaved changes are detected by comparing snapshots, not with a dirty flag

`LayerManager.hasUnsavedChanges()` serializes the current state and compares it
with the JSON of the last save/load. The property panels change Fabric objects
directly without notifying LayerManager, so a flag set on layer events would
miss most edits. The comparison also clears itself when a change is undone by
hand. It only runs when needed (before opening a project or closing).

## Loading rebuilds objects with Fabric, not with the `add*Layer` methods

`LayerManager.loadProject` uses Fabric's `enlivenObjects` and then the shared
`addLayer`. `addTextLayer`, `addRotatorLayer`, etc. build fixed default objects,
fetch default images from the platform, and `addRotatorLayer` also
adds a separate background image layer, so they can't recreate a saved object.
All objects are rebuilt **before** the canvas is cleared, so a file that fails
to load leaves the current project untouched.

## Images are saved by path, not embedded

In the Windows app. The project stores `imageSrc` (absolute path), like the rest
of the editor and the INI export. The browser has no paths, so it does embed
them (above). Embedding image data would make files large and need a second
loading path. The cost: projects don't survive moving images or changing
machines (see `docs/project-format.md`, Limits).

## Pure logic stays out of Tauri modules (`SkinIniBuilder`, `ProjectSerializer`)

INI generation and project serialization import nothing from Tauri or the
filesystem; `ExportToINI.ts` and `ProjectIO.ts` do the I/O through `platform`. That keeps them
testable with Vitest. Tests use plain stub objects instead of Fabric objects,
because Fabric needs a DOM (and text needs a real canvas) that the Node test
environment doesn't have.

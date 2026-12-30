# Design decisions

Why things are built the way they are, for choices that look odd or easy to
"simplify" later. `CHANGELOG.md` says **when** something changed; this file
says **why**.

Add an entry in the same commit as the change when a choice isn't obvious from
the code: what was decided, why, and what would break if it were undone.
Newest first. If a decision is reversed, edit its entry instead of deleting it.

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

## Bar layers set a top-left origin explicitly

`LayerManager.addBarLayer`. Fabric 7 changed the default `originX`/`originY`
from left/top to center. The bar's two rects and their group set
`originX: "left"`, `originY: "top"` so the foreground (the filled part) starts
at the background's left edge, as a Rainmeter Bar meter does, and so the
group's `left`/`top` is the top-left corner that `SkinIniBuilder` exports as
X/Y and the Bar panel shows. Removing these makes the bar centered again.

## Closing the window always works, even if the unsaved-changes check fails

`CloseGuard.ts`. Once a close-requested listener exists, Tauri no longer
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
look up default image paths with `resourceDir()`, and `addRotatorLayer` also
adds a separate background image layer, so they can't recreate a saved object.
All objects are rebuilt **before** the canvas is cleared, so a file that fails
to load leaves the current project untouched.

## Images are saved by path, not embedded

The project stores `imageSrc` (absolute path), like the rest of the editor and
the INI export. Embedding image data would make files large and need a second
loading path. The cost: projects don't survive moving images or changing
machines (see `docs/project-format.md`, Limits).

## Pure logic stays out of Tauri modules (`SkinIniBuilder`, `ProjectSerializer`)

INI generation and project serialization import nothing from Tauri or the
filesystem; `ExportToINI.ts` and `ProjectIO.ts` do the I/O. That keeps them
testable with Vitest. Tests use plain stub objects instead of Fabric objects,
because Fabric needs a DOM (and text needs a real canvas) that the Node test
environment doesn't have.

# Changelog

What changed, when, and in which commit, newest first. Use it to find when a
behavior changed: scan the area tags, then `git show <hash>`.

- Format: `- [area] what changed (hash)`. Areas: `canvas`, `layers`, `text`,
  `fonts`, `image`, `rotator`, `bar`, `shape`, `export`, `ui`, `updater`,
  `backend`, `build`, `ci`, `deps`, `docs`, `tests`.
- New entries go under **Unreleased** in the same commit as the change, without
  a hash (find it later with `git log -L '/<text>/,+1:CHANGELOG.md'` or
  `git blame CHANGELOG.md`).
- On release, rename **Unreleased** to `## [x.y.z] - YYYY-MM-DD (tag commit)`.
- User-facing text for the update dialog goes in `RELEASE_NOTES.md`, not here.

## Unreleased

- [ui] One set of corner sizes: 14px for panels, bars, windows and notifications, 8px for every button, field and row inside them, 12px for menus. Buttons and bars were pills beside squarer fields
- [ui] Notifications close by themselves again after an earlier one was closed with the X or swiped away
- [ui] Notifications leave upward with a fade, the way they came, and are swiped away upward; they slid out to the right
- [ui] Bottom bars: tools stay in the middle and zoom moves to the corner (a centered pair in narrower windows), all buttons are the same size (`BarButton.tsx`), and the Bar tool has its own icon instead of a second minus sign. The Reset View button is gone; the percentage and Ctrl+0 do the same
- [export] Windows app: exporting again over a skin that is loaded in Rainmeter works; it failed because Rainmeter locks the skin's fonts
- [image] Turned images export with `TransformationMatrix` instead of `ImageRotate`, moved by `Calc` measures. Stretched and turned images landed far off: Rainmeter ignores calculations inside the matrix. Checked in Rainmeter 4.5.28
- [text] Lines of longer texts sit where Rainmeter puts them; ten lines drifted 4px apart, because Chrome rounds a font's height to whole pixels
- [docs] The drawing rules were compared with real Rainmeter: screenshots in `prototypes/canvas-research/calibration`, findings in `docs/canvas-research.md`
- [ui] New look in light and dark, after the website's pictures of the app: panels and pill-shaped bars float over the canvas, black instead of red, filled fields, the new logo, Instrument Sans (bundled; no more fonts from Google). Theme, Reddit, Discord, bug report and version moved to the layer panel's footer; "Import Project"/"Save Project"/"New Project" are now Open, Save and New
- [ui] New app icon with the logo (`src-tauri/icons`)
- [ui] Properties panels start with what a layer shows, then font, color, size and position (`Section.tsx`, `FrameFields.tsx`); text alignment sits beside the angle
- [canvas] The canvas fills the window behind the panels; Zoom to Fit and the zoom buttons use the part they leave free
- [ui] Bigger controls on touch screens (`touch:` in Tailwind); long file names no longer push the Choose button out of the missing-images dialog
- [image] Crop (double-click a picture or use the panel; drag the sides, or the picture behind them), tint, opacity and greyscale: `ImageCrop`, `ImageTint`, `Greyscale`
- [layers] The layer list can hide, lock, rename (also by double-click) and duplicate layers (Ctrl+D). Deleting moved into each row's menu. Locked layers can't be picked, nudged or deleted from the canvas
- [export] Hidden layers aren't exported. Section names come from layer names, made safe and unique (`layerNames.ts`)
- [text] Disk sizes export like "112.6 GB" instead of raw bytes
- [export] RAM measures (used in % or GB, free, total) and network measures (download, upload) for text, bars and rotators. Network bars and rotators have a "Full at" speed, 100 Mbps by default
- [ui] Measure dropdowns in all panels come from the measure tables (`MeasureFields.tsx`)
- [text] Left, center and right alignment (`StringAlign`): X is that side of the text, so changing values like clocks grow from there. Changing it leaves the text in place
- [text] Text turns around its middle, like images and shapes, both with the handle and in the panel; it turned around its top-left corner
- [text] Text is drawn inside its selection box again: it sat 5-8px too high at the default size, in every font, since the own canvas (193bc20). Exported positions were not affected
- [canvas] Fabric.js is gone: our own canvas (`src/canvas/Stage.ts`) and layer data shaped like Rainmeter's meters (`src/meters`). Checked: canvas and exported skin match for every layer type
- [canvas] Images and bars have resize handles, images and text can be turned by hand, rotators have a draggable pivot; dragging snaps to the skin and other layers (Alt: off); two fingers zoom and pan on touch screens
- [canvas] X/Y in every panel is the top-left corner relative to the skin, like in the exported file (it was relative to the canvas, and the center for images and shapes). The skin can no longer be dragged; pan the view instead
- [rotator] The needle turns around its pivot point in the editor and lands there in the export; scroll-to-resize also resizes the needle (`TransformationMatrix`)
- [image] Stretched and turned images export undistorted; images and rotators export with smooth edges (`AntiAlias=1`)
- [text] Text height follows each font's own measurements; line breaks export as `#CRLF#`
- [export] Meter positions and sizes are whole numbers; the skin's size is no longer 1px too big
- [bar] Fill Direction: left to right, right to left, bottom to top, top to bottom (`BarOrientation`, `Flip`)
- [layers] Project format 3: our own layer data instead of Fabric's. Formats 1 and 2 still open. A project with a missing image opens with an outline in its place
- [deps] Remove fabric
- [build] Browser version: `npm run build:web` makes a static site in `dist-web/`; `src/platform` holds everything that differs between the Windows app and the browser, ESLint keeps Tauri imports inside `src/platform/tauri`. `npm run dev` now runs the real browser version; the Tauri mock is gone (`docs/browser-version.md`)
- [export] Browser: download the skin as `.zip` or as a `.rmskin` installer (`skinPackage.ts`). The Windows export writes the same files as before
- [layers] Projects can hold their images in an optional `images` field (written by the browser version); the Windows app writes them to its data folder on open. Opening a project says which of its fonts are missing
- [layers] Browser: the last project is restored on reload (`autosave.ts`), New Project button, old projects ask for their images
- [image] Changing an image refreshes the size fields and is an undo step right away (it waited for the next click)
- [fonts] Browser: imported fonts are kept in browser storage; web builds publish only fonts whose license text allows it (`WEB_FONTS` in `vite.config.ts`)
- [rotator] The rotator helpers follow the dragged layer exactly: they drifted when zoomed and broke on touch screens
- [ui] Below 1024px the canvas uses the full width and the panels open over it, so the editor works on phones and narrow windows (properties and Export were unreachable)
- [build] Remove unused `FontPreload.ts`; `npm run typecheck` also checks `vite.config.ts`
- [text] Exported text sits where the editor shows it: text layers are anchored top-left (since Fabric 7 X/Y was the text's center, so export was off by half its size and rotated text turned around the wrong point). Text in older project files is converted on open without moving
- [export] Default black text exports as `0,0,0` instead of `0,0,11`; FontSize uses 4/3 px per point instead of 1.33 (0.25% smaller)
- [docs] `docs/canvas-research.md`: what should draw skins instead of Fabric, with prototypes in `prototypes/canvas-research/` (no app change)
- [ui] Window title is "Rainmeter Editor"; removed the "Coming Soon" RAM/Network measure entries and Account footer; background color note shortened to one line; unused `Topbar.tsx` deleted
- [ui] Number fields have limits (sizes and font size at least 1, opacity 0-100, radius and stroke at least 0); out-of-range input is clamped on blur
- [export] Export dialog: Name is required, Enter submits, fields are remembered, cancelling the folder picker no longer shows "Export Failed", an existing skin folder asks before being overwritten, and errors show the real message
- [export] Images are copied before the export reports success (the copies weren't awaited)
- [canvas] The skin is fitted into the visible canvas area on start (never enlarged), and Zoom to Fit uses the visible area instead of the whole canvas element; an empty canvas shows a how-to hint
- [text] The font dropdown always lists the layer's current font, so it's no longer blank for the default font
- [canvas] Undo/redo (Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z, buttons beside Export) for every editor change, up to 100 steps; restores project snapshots (`undoRedo.ts`, `History.ts`)
- [export] Bar meters export the foreground color as `BarColor` and the background as `SolidColor`; they were swapped since the bar was added
- [bar] New bars are anchored top-left again: since Fabric 7 the background and foreground were centered on the click point and the foreground was centered on the background, and export X/Y were off by half the bar's size
- [docs] `docs/project-format.md` (the `.rmproj` format and how to change it) and `docs/decisions.md` (why non-obvious things are built as they are); CLAUDE.md points to both; roadmap item 9 done
- [layers] Ctrl+S / Ctrl+O save and open projects (also while typing in a field); toasts shared with the sidebar buttons in `projectActions.ts`
- [tests] Saved v1 example project (`__fixtures__/project-v1.rmproj`) must keep opening and exporting the same INI
- [ui] Closing the window with unsaved project changes asks first (`CloseGuard.ts`, `core:window:allow-destroy` permission)
- [layers] Save Project / Import Project buttons save and open `.rmproj` files (versioned JSON: background, layers, Fabric object data; images by path). Opening warns about unsaved changes. Pure `ProjectSerializer.ts` + round-trip tests, I/O in `ProjectIO.ts`, `LayerManager.loadProject`/`hasUnsavedChanges`
- [canvas] Delete/Backspace removes the selected layers; arrow keys nudge them (Shift: 10px); Esc and V/T/I/S/R/B switch tools
- [ui] Tool and zoom controls share one bottom bar that wraps on narrow windows instead of overlapping
- [ui] Number fields ignore invalid input, revert it on blur, and step with ArrowUp/ArrowDown
- [canvas] `npm run dev` runs in a plain browser with a Tauri mock (`src/dev/tauriBrowserMock.ts`, dev only); `.claude/launch.json` (40d763a)
- [build] Remove 29 debug `console.log` calls; ESLint warns on new ones; drop unused version state in sidebar-right (1615ea2)
- [ui] Measure dropdowns render from the measure tables; same IDs, labels, order (0a08cbe)
- [export] Measure if/else chains replaced by tables in `measures.ts`; output byte-identical (cba58eb)
- [layers] Layer types moved to `src/types/layers.ts`; LayerContext uses `LayerConfig` (4615805)
- [backend] Remove unused walkdir/zip/image/rust-ini, the commented-out .rmskin packager (recover: `git show b96c83a:src-tauri/src/main.rs`) and template `lib.rs` (a1e48a6)
- [build] Add ESLint 9 and Prettier; `lint`, `format`, `format:check` scripts; `check` and CI now include lint and format check (f21a8c1)
- [build] Fix lint errors: stray `console.log;` in export, `var` in canvas moving handler, case-block `const` in updater (f21a8c1)
- [build] Reformat codebase with Prettier, formatting only, in `.git-blame-ignore-revs` (33532d5)
- [ci] Add `ci.yml`: runs `npm run check` on Windows for pushes to main and PRs
- [docs] Add this changelog and the rules for keeping it
- [export] Split pure INI generation into `SkinIniBuilder.ts` (`buildSkinIni`); `ExportToINI.ts` keeps file I/O. Output unchanged (71449a9)
- [tests] Add Vitest and `.ini` file snapshots for every measure, layer and shape type (71449a9)
- [updater] Release notes start on their own line in the update dialog (71449a9)
- [build] Add `typecheck`, `test`, `check:rust`, `check` scripts; remove unused `react-beautiful-dnd` (4eed0b8, 71449a9)
- [docs] Add `CLAUDE.md`; move `analysis_results.md` to `docs/roadmap.md` (4eed0b8)
- [build] Remove dead code: old `PropertiesSidebar.tsx`, stray `src/main.rs`, `src-tauri/2`, `removedcss.txt`, manual test components (4eed0b8)

## [0.3.1] - 2026-12-13 (1487deb)

- [canvas] Clicking the canvas background opens the skin background properties (1487deb)
- [canvas] Selection handles hide when clicking away from a layer (1487deb)

## [0.3.0] - 2026-09-27 (c560da0)

- [fonts] Fix font name/family detection and local font caching (`getFontName.ts`, `LocalFontManager.ts`) (4b2a92a)
- [layers] LayerManager rework for font handling (4b2a92a)

## [0.2.9] - 2026-09-26 (ddf6fcf)

- [canvas] Fix canvas rendering after the Fabric.js version upgrade (ddf6fcf)
- [fonts] Fix custom font loading; rework `FontPreload`, `LocalFontManager`, `singleFontLoad` (03d7652)
- [export] Large ExportToINI rewrite alongside the font fixes (03d7652)

## 2026-04-19 (untagged)

- [deps] Dependabot bumps: vite 7.3.2, picomatch, yaml 2.8.3, brace-expansion 2.1.0, glob 10.5.0, bytes 1.11.1, time 0.3.47 (merge commits 4a596dc..e8ce847)

## [0.2.8] - 2026-04-14 (60d6727)

- [canvas] Zoom in the editor (`ZoomControl`) (9496ee7)
- [ci] Release workflow fixes (b1e6b5b, eea4276, 950d983)

## [0.2.7] - 2026-04-14 (a4e27b0)

- [shape] Shape tool: rectangle, circle, triangle, line, with Shape meter export (a4e27b0)
- [deps] tar and fabric bump (fabric 7) (53752fa)

## [0.2.6] - 2025-07-17 (1ee40f9)

- [updater] Auto-update via GitHub Releases and `latest.json`; release workflow and signing (1f6c515..a8cbcbd)
- [docs] Issue templates, README updates (c87cb07, dfe7437, 325f121)
- [deps] Dependabot bumps (vite 5.4.19, tokio, ring, plugin-shell, ...)

## 0.1.3 – 0.2.5 - 2024-12-30 to 2025-01-21 (untagged)

- [ui] Themes; themed scrollbars (70439f6, f240029)
- [rotator] Fix rotator UI not updating (57aa18c, 9803698)
- [layers] Fix layer reordering (15ba46a)
- [ui] New UI with skin properties and per-type properties panels (1249aab, 1828b78, 5a957ca)
- [bar] Bar meter (3d361d9, 8d8c5d5)
- [rotator] Rotator meter with on-canvas handles (5cf9e02, 47e6aa9, 402ef12)
- [image] Image export rotation fix (b4ecc7e)
- [canvas] Skin background group (0e62912)
- [text] Text transparency (fb97a22)
- [canvas] Rotation and alignment fixes; image scaling (00a1713, b2dcdf8)
- [image] Image layers (PNG only) and object rotation (c022c56, b307520, 5cf7d89)
- [text] CPU and disk measures for text (b442d53, fc4b1ca)
- [layers] Layer deletion; layer numbering fix (028d66b, 3228636)
- [export] Scroll-to-resize export option (c580f54, ca7ac59)
- [export] `#Scale#` scaling on export (44b5a44)
- [updater] First updater setup (1165f04)
- Initial commit (31bb7ef)

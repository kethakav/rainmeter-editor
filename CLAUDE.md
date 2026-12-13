# Rainmeter Editor

A visual editor for [Rainmeter](https://www.rainmeter.net/) skins. Users place layers on a canvas and export a Rainmeter skin folder (`.ini` + `@Resources/Fonts` + `@Resources/Images`). Windows-only.

**Stack:** Tauri 2 (Rust backend) · React 18 + TypeScript · Vite · Tailwind + shadcn/ui (`src/components/ui`) · Fabric.js v7 for the canvas.

## Commands

- `npm run tauri dev` — run the desktop app (Vite on port 1420 + Tauri window)
- `npm run typecheck` — TypeScript check, fast; run after every change
- `npm run build` — typecheck + Vite production build
- `npm run check:rust` — `cargo check` on `src-tauri`
- `npm run check` — build + Rust check (run before declaring work done)

There are no automated tests or linter yet. `npm run dev` alone runs in a browser, but Tauri APIs (`@tauri-apps/*`: fs, dialog, path, convertFileSrc) fail there.

## Architecture

- `src/services/LayerManager.ts` — **source of truth**. Singleton (`LayerManager.getInstance()`) holding the Fabric canvas, the `layers: LayerConfig[]` list, the active tool and layer counters. React subscribes via `subscribeToLayerChanges` / `subscribeToToolChanges`. Mutate layers through its methods so listeners fire.
- `src/context/*` — thin React contexts (selected layer, tool, canvas). `LayerContext` has its own minimal `Layer` type; the real one is `LayerConfig` in LayerManager.
- `src/services/CanvasManager.ts` — second singleton holding the same canvas; used by `CanvasRenderer` and `mode-toggle`.
- `src/components/CanvasRenderer.tsx` — creates the Fabric canvas and wires events.
- `src/components/sidebar-left.tsx` / `LayersSidebar.tsx` — layer list (drag-reorder with `@dnd-kit`).
- `src/components/sidebar-right.tsx` — picks the panel in `src/components/PropertiesSidebar/*Properties.tsx` by layer type.
- `src/services/ExportToINI.ts` — `exportSkin()`: opens a dialog, builds the INI via the `RainmeterSkinExporter` class, copies fonts/images. Dispatches on `layer.measure` string IDs (e.g. `"date-yyyy-mm-dd"`) in a long if/else chain.
- `src/services/*Font*` — local font loading (opentype.js / fontname).
- `src/services/CheckForAppUpdates.ts` — auto-update via the Tauri updater plugin.
- `src-tauri/src/main.rs` — the real entry point; commands `create_directory`, `copy_file`, `save_file_content`. `lib.rs` is unused template code, but Cargo.toml's `[lib]` points at it, so leave it unless you also edit Cargo.toml.

### Layer types
`text`, `shape` (rect/circle/triangle/line), `image`, `rotator`, `bar` (`LayerType` enum in LayerManager).

### Adding a new measure
1. Add the option to the relevant panel's measure dropdown (e.g. `PropertiesSidebar/TextProperties.tsx`).
2. Add a branch for the same string ID in `ExportToINI.ts` that emits the `[Measure...]` section and the meter.
3. Handle any canvas preview text in `LayerManager.ts` if the layer shows sample text.
Keep the string IDs identical across all three files.

## Rainmeter export conventions
- Coordinates are relative to the skin background group and written as `(x * #Scale#)`.
- Fabric angles are degrees; Rainmeter `Angle` is radians.
- Colors are `R,G,B,A` (see `hexToRgb`, which folds in opacity).

## Releases (owner does this; don't tag or push without asking)
1. Bump the version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json` (keep them equal).
2. Update `RELEASE_NOTES.md`.
3. Push a `vX.Y.Z` tag. `.github/workflows/release.yml` builds, signs (secrets `TAURI_SIGNING_PRIVATE_KEY*`), and publishes `latest.json` for the updater.
Don't change the updater endpoint/pubkey in `tauri.conf.json`.

## Conventions
- Path alias `@/` → `src/`.
- New UI primitives come from shadcn (`components.json`); don't hand-edit `src/components/ui` unless needed.
- Work on a branch, not `main`.
- Roadmap / feature ideas: `docs/roadmap.md`.

# Rainmeter Editor

A visual editor for [Rainmeter](https://www.rainmeter.net/) skins. Users place layers on a canvas and export a Rainmeter skin folder (`.ini` + `@Resources/Fonts` + `@Resources/Images`). Runs as a Windows app (Tauri) and in a browser (static files, `docs/browser-version.md`).

**Stack:** Tauri 2 (Rust backend) · React 18 + TypeScript · Vite · Tailwind + shadcn/ui (`src/components/ui`) · Fabric.js v7 for the canvas.

## Commands

- `npm run tauri dev` — run the desktop app (Vite on port 1420 + Tauri window)
- `npm run dev` — the browser version at http://localhost:1420 (`.claude/launch.json` config `web`), fully working: images, fonts, save/open, export
- `npm run build:web` — browser version as static files in `dist-web/` (relative URLs, only fonts allowed by `WEB_FONTS`); `npm run preview:web` serves it
- `npm run typecheck` — TypeScript check, fast; run after every change
- `npm run build` — typecheck + Vite production build
- `npm test` — Vitest (INI export snapshot tests); `npm run test:watch` while iterating
- `npm run check:rust` — `cargo check` on `src-tauri`
- `npm run lint` / `npm run lint:fix` — ESLint (0 errors required; warnings are existing debt)
- `npm run format` / `npm run format:check` — Prettier
- `npm run check` — build + lint + format check + tests + Rust check (run before declaring work done; CI runs the same)

## Architecture

- `src/platform/` — everything that depends on where the editor runs: dialogs, files, images, fonts, autosave, updates. `types.ts` is the interface, `tauri/` and `browser/` implement it, `index.ts` picks one at startup (`import { platform } from "@/platform"`; read it inside functions, it's unset at module load). Only `src/platform/tauri` may import `@tauri-apps/*` (ESLint enforces it). A new native feature needs both implementations, or an optional member.
- `src/services/LayerManager.ts` — **source of truth**. Singleton (`LayerManager.getInstance()`) holding the Fabric canvas, the `layers: LayerConfig[]` list, the active tool and layer counters. React subscribes via `subscribeToLayerChanges` / `subscribeToToolChanges`. Mutate layers through its methods so listeners fire.
- `src/context/*` — thin React contexts (selected layer, tool, canvas). Layer types (`LayerConfig`, `LayerType`, ...) live in `src/types/layers.ts`.
- `src/services/CanvasManager.ts` — second singleton holding the same canvas; used by `CanvasRenderer` and `mode-toggle`.
- `src/components/CanvasRenderer.tsx` — creates the Fabric canvas and wires events.
- `src/components/sidebar-left.tsx` / `LayersSidebar.tsx` — layer list (drag-reorder with `@dnd-kit`).
- `src/components/sidebar-right.tsx` — picks the panel in `src/components/PropertiesSidebar/*Properties.tsx` by layer type.
- `src/services/SkinIniBuilder.ts` — `buildSkinIni()`: **pure** INI generation (no Tauri/fs), via the `RainmeterSkinExporter` class. Looks up `layer.measure` IDs (e.g. `"date-yyyy-mm-dd"`) in `measures.ts`. Returns the INI plus the fonts/images to copy.
- `src/meters/` — layer types that have moved to our own data and drawing (so far: bars). `bar.ts` is pure (data, drawing, format 1 conversion), `BarObject.ts` hosts it in Fabric. New bar options go in `BarMeter`; move the other types the same way (`docs/canvas-research.md`, Plan).
- `src/services/measures.ts` — **measure tables** (`TEXT_MEASURES`, `ROTATOR_MEASURES`, `BAR_MEASURES`): ID, dropdown label, category and the exported `[Measure]` sections. Both the properties panels and the exporter read them.
- `src/services/ExportToINI.ts` — builds the skin and hands it to `platform.exportSkin`: a folder on Windows, a `.zip`/`.rmskin` download in the browser (`src/platform/browser/skinPackage.ts`, pure). Keep Tauri imports out of SkinIniBuilder so it stays testable.
- `src/services/*Font*`, `fontMetadata.ts` — font list, loading and name reading (fontname). In the browser the built-in list is made at build time in `vite.config.ts`.
- `src/services/ProjectSerializer.ts` — **pure** project (`.rmproj`) format: `serializeProject()` (state → versioned JSON), `parseProject()` (validate), `restoreProject()` (JSON → objects via an injected reviver). Same split as SkinIniBuilder: no Tauri imports.
- `src/services/ProjectIO.ts` — save/open/new; `autosave.ts` restores the last project where `platform.autosave` exists (browser); `projectActions.ts` wraps them with toasts for the sidebar buttons and Ctrl+S / Ctrl+O.
- `LayerManager.getProjectSnapshot()` / `loadProject()` / `hasUnsavedChanges()` — editor state ↔ project; `platform.installCloseGuard` asks before closing with unsaved changes.
- `src/platform/tauri/checkForAppUpdates.ts` — auto-update via the Tauri updater plugin.
- `src-tauri/src/main.rs` — the real entry point; commands `create_directory`, `copy_file`, `save_file_content`. The frontend uses the fs/dialog plugins directly and doesn't call these commands today.

### Layer types

`text`, `shape` (rect/circle/triangle/line), `image`, `rotator`, `bar` (`LayerType` enum in `src/types/layers.ts`).

### Adding a new measure

1. Add an entry to the right table in `src/services/measures.ts` (ID, label, category, sections; text measures also set the meter `text`). This adds it to the panel dropdown and the export.
2. If the layer shows sample text on the canvas, handle the ID in `LayerManager.ts` (text preview).
3. Run `npm test -- -u`: the tests export every table entry, so a new snapshot section appears. Review the `.ini` diff.
4. A new category (e.g. RAM) also needs its `SelectItem` in the panel's category dropdown.

## Export snapshot tests

`src/services/SkinIniBuilder.test.ts` feeds stub layers (plain objects with only the Fabric fields the exporter reads) to `buildSkinIni` and compares against `src/services/__snapshots__/*.ini`. A failing snapshot means exported skins changed: if intended, update with `npm test -- -u` and review the `.ini` diff; if not, it's a regression.

## Project files (`.rmproj`)

- The format is documented in `docs/project-format.md`. Saved files must keep opening in later versions: read its "Changing the format" section before changing what `serializeProject()` writes or `parseProject()` accepts.
- `src/services/__fixtures__/project-v1.rmproj` and `project-v2.rmproj` are saved files of each format; never edit them to make a test pass. A failing fixture test means old projects would break.
- The snapshot is also meant for undo/redo: new editor state that should survive a save (a new layer field, a new Fabric property LayerManager sets) goes into the serializer too (`EXTRA_FABRIC_PROPS` for Fabric properties).

## Rainmeter export conventions

- Coordinates are relative to the skin background group and written as `(x * #Scale#)`.
- Fabric angles are degrees; Rainmeter `Angle` is radians.
- Colors are `R,G,B,A` (see `hexToRgb`, which folds in opacity).

## Releases (owner does this; don't tag or push without asking)

1. Bump the version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json` (keep them equal).
2. Replace `RELEASE_NOTES.md` with this release's notes only (it's overwritten each release, not a changelog). Its whole text becomes the GitHub release body and `update.body`, shown as plain text in a native dialog (`checkForAppUpdates.ts`: `Release notes: ${update.body}`). So: no markdown headings, links or bold (shown literally); one short user-facing line per change, starting with `- `; plain words, no file or code names; keep it to ~5 lines so the dialog stays small.
3. In `CHANGELOG.md`, rename `## Unreleased` to `## [x.y.z] - YYYY-MM-DD (hash)` and start a new empty `## Unreleased`.
4. Push a `vX.Y.Z` tag. `.github/workflows/release.yml` builds, signs (secrets `TAURI_SIGNING_PRIVATE_KEY*`), and publishes `latest.json` for the updater.
   Don't change the updater endpoint/pubkey in `tauri.conf.json`.

## Changelog and debugging regressions

- Every change that alters behavior, build, CI or dependencies adds one line under `## Unreleased` in `CHANGELOG.md`, in the same commit: `- [area] what changed`. Rules and area tags are at the top of that file.
- To find when something broke: read `CHANGELOG.md` (small) before `git log`, pick candidate entries by area, then `git show <hash>`. Use `git bisect` with `npm test` once an export regression has a failing snapshot.
- CI (`.github/workflows/ci.yml`) runs `npm run check` on pushes to main and on PRs. Check a red run with `gh run list` / `gh run view --log-failed`.

## Conventions

- Path alias `@/` → `src/`.
- Run `npm run format` before committing. `src/components/ui` and `src/hooks/use-toast.ts` are shadcn-generated and excluded from ESLint and Prettier.
- Formatting-only commits go in `.git-blame-ignore-revs`.
- New UI primitives come from shadcn (`components.json`); don't hand-edit `src/components/ui` unless needed.
- Work on a branch, not `main`.
- Roadmap / feature ideas: `docs/roadmap.md`.
- Why non-obvious things are built the way they are: `docs/decisions.md`. Read it before reworking something that looks odd; add an entry (same commit) when you make a choice that isn't obvious from the code. `CHANGELOG.md` records when, `docs/decisions.md` records why.

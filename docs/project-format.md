# Project file format (`.rmproj`)

Saved by **Save Project** (Ctrl+S) and opened by **Import Project** (Ctrl+O).
The format is a promise to users: a file saved by any released version must
open in every later version. Read [Changing the format](#changing-the-format)
before touching it.

Code: `src/services/ProjectSerializer.ts` (format, pure), `ProjectIO.ts` (save,
open), `src/platform` (dialogs, files, images), `LayerManager.loadProject` (shows it). Example
files: `src/services/__fixtures__/project-v*.rmproj`, checked by
`ProjectSerializer.test.ts`.

## Shape

UTF-8 JSON, pretty-printed:

```json
{
  "version": 3,
  "app": "rainmeter-editor",
  "skin": { "width": 400, "height": 300, "fill": "#ffffff" },
  "layers": [ ... ],
  "images": { ... }
}
```

| Field     | Meaning                                                              |
| --------- | -------------------------------------------------------------------- |
| `version` | Format version (integer). Currently `3`. Newer versions are refused. |
| `app`     | Always `"rainmeter-editor"`. Informational.                          |
| `skin`    | Size of the skin, and the preview color behind it (not exported).    |
| `layers`  | Layers **bottom to top**: the same order as `LayerManager.layers`.   |
| `images`  | Optional. Image data by `imageSrc`: see below.                       |

### `layers[]`

| Field               | Meaning                                                                               |
| ------------------- | ------------------------------------------------------------------------------------- |
| `id`                | Layer id (`layer_<time>_<random>`), kept across save/load.                            |
| `type`              | `text`, `shape`, `image`, `rotator` or `bar` (`LayerType`). Anything else is refused. |
| `name`              | Name in the layer list, e.g. `Text3`. New layers continue the numbering after load.   |
| `visible`, `locked` | Layer visibility and lock.                                                            |
| `measure`           | Measure ID from `measures.ts` (e.g. `time-hour-minute-24`), or `""`.                  |
| `imageSrc`          | Image and rotator layers: absolute path, or a key of `images`. Otherwise `""`.        |
| `meter`             | The layer's data: see below.                                                          |

### `meter`

Shaped like Rainmeter's meters. The exact fields are the `...Meter` types in
`src/meters`; `readMeter` checks them. All have `type` (same as the layer's) and
`x`, `y`: the top-left corner before turning, **relative to the skin**. Colors are
`"#rrggbb"` with an opacity from 0 to 1, angles are clockwise degrees.

| Type      | Fields                                                                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `text`    | `text` (lines separated by `\n`), `align` (`left`, `center`, `right`: the part of the text at `x`; missing means `left`), `font` (full name), `fontSize` (px), `color`, `opacity`, `angle` (around `x`, `y`) |
| `shape`   | `shape` (`rect`, `circle`, `triangle`, `line`), `w`, `h` (0 for lines), `angle` (around the middle), `radius`, `fillColor`, `fillOpacity`, `strokeColor`, `strokeOpacity`, `strokeWidth`                     |
| `image`   | `w`, `h`, `angle` (around the middle)                                                                                                                                                                        |
| `rotator` | `w`, `h` (the picture's own size), `offsetX`, `offsetY` (turning point, from the picture's middle), `startAngle`, `rotationAngle`, `maxSpeed` (as for bars)                                                  |
| `bar`     | `w`, `h`, `orientation` (`horizontal`, `vertical`), `flip`, `maxSpeed` (Mbps, network measures only; missing means 100), `barColor`, `barOpacity`, `solidColor`, `solidOpacity`                              |

### `images`

Written by the browser version, which has no file paths. Maps each `imageSrc` in
use (e.g. `"image:mya1-x7"`) to a PNG data URL
(`"data:image/png;base64,..."`). The Windows app writes these images to
`images/` in its data folder when it opens the project, and points the layers at
those files. The field exists only in files, never in undo or autosave snapshots.

## Limits

- **Image paths are absolute** in projects saved by the Windows app. Moving the project to another PC, or moving or
  renaming the images, breaks them. Images are not copied next to the project. The browser
  version can't read paths and asks for the images again; ones that aren't found
  show a stand-in and keep their path.
- **Fonts are stored by name only** (`font`). The font must be installed
  in the app's font folder on the machine that opens the project.
- Nothing about the export dialog (skin name, author, scroll-resize) is saved.

## Versions

`parseProject` converts older versions (`readState`, `src/meters/fromFabric.ts`).

- **3**: every layer has `meter`, relative to the skin. No Fabric data.
- **2**: bar layers had `meter`, others Fabric.js `toObject()` data in `object`;
  everything in canvas coordinates, with the skin's position in `background`.
  Only written by development versions.
- **1**: Fabric data for all layers. Rotator and shape settings were strings in
  `properties`.

## Changing the format

1. **Additive changes** (a new optional field) keep the version. Loading must
   work when the field is missing (old files): a new `meter` field gets the default
   of its `new...()` function.
2. **Anything else** (renaming, removing or re-meaning a field): bump
   `PROJECT_VERSION`, and in `parseProject` convert older versions to the new
   shape before returning, so old files keep opening. Never delete an older
   version's converter.
3. Keep the files in `src/services/__fixtures__` as they are, and their tests
   passing. For a new version, add a new fixture next to them.
4. Update this document and add a line to `CHANGELOG.md`.

The same snapshot (`LayerManager.getProjectSnapshot()`) is meant to back
undo/redo, so it must stay complete: everything needed to rebuild the editor
state goes in the file.

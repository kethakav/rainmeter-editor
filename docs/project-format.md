# Project file format (`.rmproj`)

Saved by **Save Project** (Ctrl+S) and opened by **Import Project** (Ctrl+O).
The format is a promise to users: a file saved by any released version must
open in every later version. Read [Changing the format](#changing-the-format)
before touching it.

Code: `src/services/ProjectSerializer.ts` (format, pure), `ProjectIO.ts` (save,
open), `src/platform` (dialogs, files, images), `LayerManager.loadProject` (rebuilds the canvas). Example
file: `src/services/__fixtures__/project-v1.rmproj`, checked by
`ProjectSerializer.test.ts`.

## Shape

UTF-8 JSON, pretty-printed:

```json
{
  "version": 2,
  "app": "rainmeter-editor",
  "background": { ... } | null,
  "layers": [ ... ],
  "images": { ... }
}
```

| Field        | Meaning                                                              |
| ------------ | -------------------------------------------------------------------- |
| `version`    | Format version (integer). Currently `2`. Newer versions are refused. |
| `app`        | Always `"rainmeter-editor"`. Informational.                          |
| `background` | The skin background, or `null` if there was none.                    |
| `layers`     | Layers **bottom to top**: the same order as `LayerManager.layers`.   |
| `images`     | Optional. Image data by `imageSrc`: see below.                       |

### `background`

| Field                     | Meaning                                                                          |
| ------------------------- | -------------------------------------------------------------------------------- |
| `left`, `top`             | Position of the background group on the canvas.                                  |
| `width`, `height`         | Size of the **group**. This is what the INI export reads as the skin size.       |
| `rectWidth`, `rectHeight` | Size of the visible dashed **rectangle** (what the Skin Properties panel shows). |
| `fill`                    | Rectangle color, e.g. `"#ffffff"`.                                               |

The group is about 1px bigger than the rectangle because of its stroke. Both are
saved; restoring only one would grow the skin by a pixel on every save/load.

### `layers[]`

| Field        | Meaning                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------- |
| `id`         | Layer id (`layer_<time>_<random>`), kept across save/load.                                               |
| `type`       | `text`, `shape`, `image`, `rotator` or `bar` (`LayerType`). Anything else is refused.                    |
| `name`       | Name in the layer list, e.g. `Text3`. New layers continue the numbering after load.                      |
| `visible`    | Layer visibility.                                                                                        |
| `locked`     | Layer lock.                                                                                              |
| `measure`    | Measure ID from `measures.ts` (e.g. `time-hour-minute-24`), or `""`.                                     |
| `fontName`   | Font chosen in the text panel, or the string `"null"` (LayerManager's default).                          |
| `imageSrc`   | Image and rotator layers: **absolute path** of the image, or a key of `images`. Otherwise `""`.          |
| `properties` | `[{ "property": "...", "value": "..." }]`: rotator offsets/angles, `shapeType`, etc. Values are strings. |
| `meter`      | Bar layers only: the bar's own data (see below).                                                         |
| `object`     | Every other layer: Fabric `toObject()` data of the layer's object (see below).                           |
| `uiElements` | Fabric data of the rotator helper group (pivot, range arc, line), or `null` for other layers.            |

### `meter`

Bar layers store this instead of `object` (`BarMeter` in `src/meters/bar.ts`):

| Field                        | Meaning                                                                   |
| ---------------------------- | ------------------------------------------------------------------------- |
| `type`                       | `"bar"`                                                                   |
| `x`, `y`                     | Top-left corner on the canvas (not relative to the skin).                 |
| `w`, `h`                     | Size.                                                                     |
| `orientation`, `flip`        | Rainmeter's `BarOrientation` (`"horizontal"` or `"vertical"`) and `Flip`. |
| `barColor`, `barOpacity`     | Filled part: `"#rrggbb"` and 0 to 1.                                      |
| `solidColor`, `solidOpacity` | Background behind it.                                                     |

### `object` and `uiElements`

These are Fabric v7's own serialization (`toObject()`), so their fields are
Fabric's: `type` (`"IText"`, `"Rect"`, `"Circle"`, `"Triangle"`, `"Line"`,
`"Image"`, `"Group"`), `left`, `top`, `width`, `height`, `scaleX`, `scaleY`,
`angle`, `fill`, `stroke`, `opacity`, `text`, `fontFamily`, `fontSize`, group
children in `objects`, and so on. On top of Fabric's defaults the serializer
adds the properties LayerManager sets when building layers
(`EXTRA_FABRIC_PROPS`: `hasControls`, `selectable`, `centeredRotation`,
`outerWidth`, ...).

Two fields are changed on purpose:

- **Images have no `src`.** Fabric would store the webview asset URL; the path
  is in `imageSrc` instead and turned back into a URL by the platform on
  load.
- **`uiElements` has no `visible`.** The rotator helpers are shown only while
  the layer is selected; they always load hidden.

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
- **Fonts are stored by name only** (`fontFamily`). The font must be installed
  in the app's font folder on the machine that opens the project.
- Nothing about the export dialog (skin name, author, scroll-resize) is saved.

## Versions

- **2**: bar layers have `meter` instead of `object`. Other layer types will
  follow. No released app has saved a project yet, so until the first release
  that does, more layers can move to `meter` within version 2.
- **1**: bars were Fabric groups of two rectangles in `object`. `parseProject`
  converts them (`barFromFabricGroup`).

## Changing the format

1. **Additive changes** (a new optional field) keep the version. Loading must
   work when the field is missing (old files).
2. **Anything else** (renaming, removing or re-meaning a field): bump
   `PROJECT_VERSION`, and in `parseProject` convert older versions to the new
   shape before returning, so old files keep opening. Never delete an older
   version's converter.
3. Keep `src/services/__fixtures__/project-v1.rmproj` as it is. It is a v1 file
   written by `serializeProject` (stub layers covering every layer type), and
   its test must keep passing unchanged. For a new version, add a new fixture next
   to it.
4. Update this document and add a line to `CHANGELOG.md`.

The same snapshot (`LayerManager.getProjectSnapshot()`) is meant to back
undo/redo, so it must stay complete: everything needed to rebuild the editor
state goes in the file.

# What should draw and edit skins?

Research report, 30 December 2026, against version 0.3.1 plus unreleased work
(commit 1c8dda0). Nothing in the app was changed. Prototypes and test pictures:
`prototypes/canvas-research/`.

Labels: **[tested]** ran here · **[read]** from documentation or source ·
**[guess]** judgement.

## Recommendation

**Write our own drawing code that follows Rainmeter's rules, on top of our own
Rainmeter-shaped layer data. Do it in steps, and keep Fabric for selecting and
dragging until the last step.** Do not switch to another library.

Why:

1. The biggest mismatches today come from how the editor uses Fabric, not from
   Fabric. Another library would keep them. **[tested]**
2. What has to match is Rainmeter's rules, and no library knows them. Those
   rules are small: the prototype draws all five meter types, containers, tint,
   wrapping and rotation in about 480 lines. **[tested]**
3. Our drawing code can run inside Fabric objects with a pixel-identical
   result, so the change can go one meter at a time with the app working
   throughout. **[tested]**

Before any of that, fix the text export bug below. It is a small fix.

**Update, 30 December 2026:** the owner chose this path, and text position, black
text and the font size factor are fixed on this branch. All steps
of the plan up to removing Fabric are done on the `next` branch. The rest of the report
describes the state before that fix.

## What limits us today

The real editor was run, layers were added with its own methods and exported,
and the exported INI was redrawn by Rainmeter's documented rules. **[tested]**
Only the redraw is ours; it has not been compared with real Rainmeter yet.

| Case                       | What happens in the export                                   | Whose fault             |
| -------------------------- | ------------------------------------------------------------ | ----------------------- |
| Any text                   | Default text lands 72 px right and 16 px down of where shown | Editor                  |
| Rotated text               | Same cause; also turns around the wrong point                | Editor                  |
| Resized rotator\*\*        | Rainmeter keeps the picture's own size; the editor grows it  | Editor                  |
| Rotator with a moved pivot | Needle 35 px sideways, 20 px up (Offset Y 40, start 60°)     | Editor                  |
| Stretched + rotated image  | Shape comes out different                                    | Editor, and Rainmeter\* |
| Text height                | Up to 23 px off at 48 px, depending on the font              | **Fabric**              |
| Text cut with "…"          | Fabric has no such feature                                   | **Fabric**              |
| Rectangle, triangle, bar   | Match (a bar is 1 px too big)                                | –                       |

\*\* Correction: users could not do this. The panel has no size fields for
rotators; the test set the size directly.

\* `ImageRotate` turns a picture before stretching it. Stretch-then-turn needs
`TransformationMatrix`. **[read]**

Details:

- **Text.** Fabric 7 made "center" the default origin. Bars were fixed;
  `addTextLayer` was not, so `left`/`top` is the text's middle, and the exporter
  writes it as X/Y, which Rainmeter treats as the top-left. Setting
  `originX: "left", originY: "top"` fixes position and rotation. Text already in
  saved projects needs converting too.
- **Text height.** Fabric puts the baseline at 0.88 × font size for every font.
  Rainmeter (DirectWrite) uses each font's own ascent. The error for the
  bundled fonts at 48 px runs from -23 px (ColorTube) to +9 px (Nestor), about
  -7 px for Abtera and JetBrains Mono. **[tested]** on font files; the ascent
  rule is **[read]** and needs a screenshot to confirm.
- **Black text** exports as `0,0,11`: the default color is the word `black`,
  read as a hex number. **[tested]**
- **Whole pixels.** Rainmeter reads X, Y, W and H as whole numbers and cuts
  fractions off. **[read, source]** The editor shows and exports fractions.
- **Font size** is divided by 1.33 instead of 4/3: 0.25% too big. **[read]**

What each meter supports in Rainmeter and not in the editor **[read]**:

| Area      | Missing or shown wrongly                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| Text      | StringAlign, Padding, ClipString (wrap and "…"), StringEffect, FontWeight, StringCase, inline styles                      |
| Shape     | Gradients, combine, arcs and curves, dashes, line (hidden in the menu), several shapes in one meter                       |
| Image     | Crop, tint, alpha, greyscale, flip, PreserveAspectRatio, tile, ScaleMargins, masks                                        |
| Bar       | Vertical, flip, BarImage, BarBorder                                                                                       |
| Rotator   | Turning around the pivot, live angle                                                                                      |
| All       | Container, TransformationMatrix, SolidColor gradient, bevel, relative positions (`10R`), AntiAlias on images and rotators |
| `#Scale#` | A rotator's picture does not grow with it, so scroll-to-resize breaks clocks                                              |

Nothing in this table is blocked by Fabric. It allows custom objects, clipping
and filters. Fabric's real costs are its text rules, resizing by stretching
(`scaleX`) where Rainmeter changes W/H, and being used as the saved data.

**News:** Rainmeter 5.0 came out on 16 December 2026. It scales skins for the
monitor and lets users zoom any skin from 10% to 500%. **[read]** `#Scale#` in
every option is then only needed for Rainmeter 4.5 users.

## The options

One skin (turned text, picture masked by a circle, clock hand, bar, wrapped
note, turned square) was drawn six ways. **[tested]** in Chromium on Linux.
"Pixels different" is out of 120,000, against our own renderer; a small number
is mostly edge smoothing.

| Way                    | Pixels different | Notes                                        |
| ---------------------- | ---------------- | -------------------------------------------- |
| Fabric's own objects   | 4,645            | Text sits high; no "…"; clip by hand         |
| Konva's own objects    | 2,617            | "…" works; text sits slightly off            |
| SVG                    | 623              | Very close; differs on the cut-off last line |
| Our code inside Fabric | 0                | Fabric gives handles and dragging            |
| Our code inside Konva  | 0                | Konva gives handles and dragging             |

Facts from the npm registry on 30 December 2026. Size is what we would ship,
compressed, bundled here **[tested]**.

| Option         | Latest stable       | License     | Size   | Verdict                                                                     |
| -------------- | ------------------- | ----------- | ------ | --------------------------------------------------------------------------- |
| **Our own**    | –                   | ours        | ~4 KB  | **Pick.** Prototype drawing code; the full one will be larger               |
| Fabric (today) | 7.4.0, 18 May 2026  | MIT         | 88 KB  | Keep as the temporary shell. We are on 7.1.0                                |
| Konva          | 10.14.0, 9 Dec 2026 | MIT         | 60 KB  | Best library if we ever need one. One maintainer listed                     |
| Leafer         | 2.3.6, 23 Dec 2026  | MIT         | 87 KB  | Editor built in; same rewrite, same mismatch                                |
| PixiJS         | 8.24.0, 18 Dec 2026 | MIT         | 172 KB | Made for speed on the graphics chip. We don't need it                       |
| Paper.js       | 0.17.1, 25 Dec 2026 | MIT         | 112 KB | Good at combining shapes; could be a helper for `Combine` later             |
| tldraw         | 5.7.0, 2 Dec 2026   | own license | 658 KB | Needs a license key in production; free hobby key shows a watermark         |
| CanvasKit      | 0.43.1, 29 Dec 2026 | BSD         | 3 MB   | Same engine Chrome already uses; no handles                                 |
| SVG / HTML     | in the browser      | –           | 0      | Accurate, but tint, masks by text and pixel tests are harder than on canvas |
| Moveable       | 0.53.0, 3 Dec 2023  | MIT         | –      | Handles only; no release in three years                                     |

Drawing speed is not a problem: 207 meters redraw in about 10 ms. **[tested]**

Accessibility: every canvas option, Fabric included, is a single picture to a
screen reader. The layer list and property panels have to carry that.

### Handles, text editing, touch

The prototype also has its own editing layer, about 310 lines: select, drag,
resize, turn, a rotator pivot handle, snapping with guide lines, text editing in
an ordinary text box, and undo. Drag, resize, turn, pivot, snap and undo gave
the same results with a mouse and with simulated touch. **[tested]**

It fits Rainmeter better than a library's handles: resizing changes W/H, text
turns around its anchor, and values stay whole numbers. Still to build:
multi-select, groups, pinch zoom, accurate hit areas, keyboard use.

## Our own renderer

### How close can it get?

- **Position, size, rotation, clipping, shapes:** should match; it is plain
  arithmetic. **[guess]** until compared with screenshots.
- **Text position:** close, using each font's own measurements and unrounded
  letter widths. Our prototype does this. **[guess]** for Windows.
- **Text pixels:** never identical. Rainmeter uses DirectWrite with grey
  smoothing. Chrome, and so the app's window, finds fonts through DirectWrite
  but paints letters with its own engine. Chrome 132 narrowed the contrast gap.
  **[read]** Expect slightly different edge darkness. On a phone or Mac, Windows
  fonts such as Segoe UI are missing, so those texts will look different.
- **Wrapping and "…":** needs screenshots. The prototype simplifies it.

### Work per meter

Rainmeter's own file length gives a feel for relative size. **[read]**

| Meter                   | Lines in Rainmeter     | Size of job **[guess]**                              |
| ----------------------- | ---------------------- | ---------------------------------------------------- |
| Bar, Rotator            | 228, 134               | Small                                                |
| Image                   | 338 + 543 for effects  | Medium; tile and ScaleMargins are extra              |
| Histogram, Line, Bitmap | 542, 468, 453          | Small to medium; they need sample data               |
| Button, Roundline       | 272, 180               | Small                                                |
| Shape                   | 1,085                  | Medium; `Combine` needs a helper library             |
| String                  | 169 + 901 + 949 layout | Largest: wrapping, inline styles, gradients, shadows |

### Can we reuse Rainmeter's code?

Not in practice. The drawing code calls Direct2D and DirectWrite, which exist
only in Windows; 129 source files mention Windows types. Compiling it for the
browser would mean writing those two systems first. No working browser port was
found. **[read]**

There is a better use of the real thing: **a "Preview in Rainmeter" button** in
the desktop app, which exports to a temporary skin and asks the installed
Rainmeter to load it. That is an exact preview. It runs a separate program, so
it should not affect our license. **[guess]**

### License

Rainmeter's program and its manual are under GPL version 2; the README says "GNU
GPL v2" and I found no "or later". This editor is MIT. Not legal advice:

| What                                                      | Effect                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------- |
| Reading the source, learning what it does                 | Fine. The GPL covers copying, changing and distributing           |
| Writing our own code from the manual and from screenshots | Stays MIT. This is the plan                                       |
| Copying, or translating line by line into TypeScript      | A derived work. The editor would have to be released under GPL v2 |
| Compiling Rainmeter's code into the app                   | Same                                                              |

If the editor ever went GPL v2, `class-variance-authority` (Apache 2.0, already
used) would be a problem, because the two licenses are considered incompatible.

I read Rainmeter's source for this report, and used it to confirm three
rules the manual leaves unclear: whole-number positions, rotators not resizing
pictures, and text turning around its anchor. The prototype is written from
scratch. To be careful, write the final renderer from the manual and the
screenshots, and don't keep Rainmeter's source open while doing it.

Ask a lawyer (or the Rainmeter team for permission) before copying any of its
code or manual text, or if you want certainty about code written by someone who
has read the source.

## Cost and risk of each path

| Path                      | What changes                                                                  | One meter at a time?                     | Main risk                                             |
| ------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------- |
| Keep Fabric, fix the bugs | Exporter, `LayerManager`, panels                                              | Yes                                      | Every new option keeps needing a workaround           |
| **Own drawing, own data** | New data model and renderer; panels, exporter, undo and saving read the model | **Yes**, inside Fabric                   | Text wrapping details; more code that is ours to keep |
| Konva or Leafer           | All 15 files that use Fabric, plus saved data                                 | No: two canvases can't share a selection | A rewrite that leaves the mismatches in place         |
| Compile Rainmeter         | Everything, plus a new drawing system                                         | No                                       | Not realistic; forces GPL                             |

## Plan

Each step can ship by itself.

0. **Fix text export** (origin, black, 4/3) in the current code. Also stop
   offering width/height on rotators, or resize the exported picture.
1. **Screenshot check.** Compare the test skin in real Rainmeter with our
   drawing, and correct the rules.
2. **First step to try: bars.** Give the bar layer its own data (X, Y, W, H,
   colors, orientation), draw it with our code inside a Fabric object, and
   export from the data. Small, and it proves the whole route.
3. **Rotator, image, shape, then text**, the same way. New options (tint, crop,
   alignment, wrapping) arrive with each.
4. **Save format 2.** Saves the new data instead of Fabric's.
5. **Containers, new meters, live preview values.**
6. **Own handles**, then remove Fabric.

### Old project files

Project saving is not in a released version yet; it is under "Unreleased" in the
changelog. **[read]** If the new data is ready before saving is released, users
never have files in Fabric's format. Even so, keep the version 1 reader: the
converter needs only `left`, `top`, `width`, `height`, `scaleX/Y`, `angle` and
origin, which are all in the file. The version 1 test file must keep opening. Old
text should stay where the editor _showed_ it, so its exported X/Y will change
on purpose.

### Testing accuracy

1. Keep test skins in the repository with real Rainmeter screenshots beside
   them. Draw each with our code and compare: strict for shapes and pictures,
   looser for text edges, plus a check on where text starts and ends.
2. Because the renderer reads meters, the exported INI can be redrawn and
   compared with the canvas automatically. That would have caught the text bug.

### The browser version

It survives, and it goes first. Its work on file access, fonts, saving and
downloads does not depend on what draws the skin. Suggested order: step 0,
browser version, then step 2 onward. Both touch `LayerManager`, saving and
export, so doing them at the same time would cause conflicts. If the browser
version is about to release project saving, consider doing step 4's format first.

The branch `browser-version` was not on GitHub when I checked, so this is based
on its description only.

## Compared with real Rainmeter

Done on 31 December 2026 with Rainmeter 4.5.28 on Windows 11, using
`calibration/EditorCheck` (`Check.ini`, `Rules.ini`) and a skin exported from the
editor. `calibration/rainmeter-4.5.28.png` and `rules-rainmeter-4.5.28.png` are
Rainmeter's own pixels. `expected.png` is our drawing of `Check.ini`, made on
Linux, where Arial and Segoe UI are replaced by other fonts.

To repeat it: copy the folder into `Documents\Rainmeter\Skins`, choose Refresh
all, load the skin and capture it. If the display scale isn't 100%, Windows
enlarges the finished picture, so a normal screenshot is blurred; Rainmeter
itself still draws at 100%.

- **Matches:** text height in six fonts, left/center/right alignment, turning
  around X/Y with each alignment, rotators with a moved pivot, bars, crop, tint,
  greyscale, opacity, and all of it with scroll-to-resize at 150%.
- **Rotators** keep their picture's size, and the `#Scale#` matrix resizes them.
- **Line positions:** baseline of line i = round(Y + ascent + i * line height),
  with unrounded font measurements.
- **Matrix:** plain numbers, `#Scale#` and `[Measure:4]` work in it, calculations
  don't.
- **Values:** `AutoScale=1` with `B` or `B/s` after `%1` gives "9.4 GB" and
  "12.2 kB/s" (1 kB is 1024 bytes). A network bar with `MaxValue` in bits fills
  as expected.

Wrapping, with `ClipString=1` and W and H set (not built in the editor yet):

- The number of lines is floor((H + 2) / line height), at least 1: a last line
  may be up to 2px too tall. Without H there is one line.
- Text that is cut ends in "…" after the last whole word that leaves room for
  it. Only a word wider than W is cut between letters; such a word gets a line
  of its own, and the text continues on the next line.
- Lines also break after a hyphen.
- `ClipString=2` without H grows the box to fit all lines.

## Open questions

- Must exported skins still support scroll-to-resize for Rainmeter 4.5?
- `Combine` for shapes: add a helper library, or leave it out at first?

## Decision needed

**Go with our own drawing code, one meter at a time, starting with bars after
the browser version?**

## Sources

Read 30 December 2026.

- Rainmeter source, commit 2e812e1: https://github.com/rainmeter/rainmeter
- Rainmeter manual source, commit 1eb468f: https://github.com/rainmeter/rainmeter-docs
  (published at https://docs.rainmeter.net)
- Versions, dates and licenses: https://registry.npmjs.org
- tldraw license keys: https://tldraw.dev/sdk-features/license-key
- Text in Chrome on Windows: https://developer.chrome.com/blog/better-text-rendering-in-chromium-based-browsers-on-windows
- Rainmeter 5.0: https://docs.rainmeter.net/history/

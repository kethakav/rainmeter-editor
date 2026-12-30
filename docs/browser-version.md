# Browser version

The same editor as static files, without Tauri or a server. One codebase: `src/platform` picks the Windows (`tauri/`) or
browser (`browser/`) implementation at startup.

## Build and try it

- `npm run dev`: the browser version with live reload, at http://localhost:1420.
- `npm run build:web`: the files to publish, in `dist-web/`. They use relative
  URLs, so they work from any folder of a site.
- `npm run preview:web`: serves `dist-web/` locally.

## What differs from the Windows app

|              | Windows app                   | Browser                                                                          |
| ------------ | ----------------------------- | -------------------------------------------------------------------------------- |
| Images       | PNG, used from where they are | Any image the browser reads, converted to PNG; can also be dropped on the canvas |
| Save project | File with image paths         | Download with the images inside                                                  |
| Export       | Skin folder                   | `.zip` of that folder, or a `.rmskin` installer                                  |
| Own fonts    | Copied to the app's folder    | Kept in browser storage                                                          |
| Reopening    | Starts empty                  | Restores the last project (autosave)                                             |
| Updates      | Asks when there is a new one  | Always the published version                                                     |

Projects from the Windows app open in the browser, which asks for their images.
Projects from the browser open in the Windows app, which writes their images to
its data folder; saving there stores paths again.

Limits: autosave holds one project per browser, so two open tabs overwrite each
other's. Browsers may clear storage (Safari does after a week without visits),
so Save Project is the lasting copy. Fonts are not stored in project files.
Converted (non-PNG) images are scaled down to at most 2560 px.

## Built-in font licenses

`npm run build:web` publishes only the fonts matched by `WEB_FONTS` in
`vite.config.ts`. This is what the license fields inside the font files say; it
is not legal advice, and the font's own site may say more.

| Font                 | License text in the file                     | Published |
| -------------------- | -------------------------------------------- | --------- |
| JetBrains Mono       | SIL Open Font License 1.1                    | Yes       |
| ColorTube            | "Free for commercial usage. Not for resale." | Yes       |
| Ailerons             | "It's free for personal use only"            | No        |
| Godber               | "FOR PERSONAL USE ONLY"                      | No        |
| Tegua DEMO           | "Demo license for personal use only"         | No        |
| SPACE NOVA           | "BUY COMMERCIAL LICENSE"                     | No        |
| Bettary Mintare      | All rights reserved                          | No        |
| Demo The Malabar     | All rights reserved                          | No        |
| Abtera, Minavora     | All rights reserved                          | No        |
| Nestor, Grantig Test | Designer's name only (both are named "Test") | No        |

Without Abtera, new text layers use JetBrains Mono Bold.

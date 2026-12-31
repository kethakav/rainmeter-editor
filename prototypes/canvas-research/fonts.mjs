// How far Fabric's text baseline is from the font's own ascent (where Rainmeter
// puts it), for the fonts shipped with the editor, at 48px.
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const opentype = require("opentype.js");
const dir = new URL("../../public/fonts/", import.meta.url).pathname;
const FABRIC = 1.13 * (1 - 0.222); // _fontSizeMult, _fontSizeFraction in Fabric 7
for (const f of readdirSync(dir)) {
  if (!/Regular|Ailerons|Bettary|ColorTube|NOVA|godber|Abtera-Bold/i.test(f))
    continue;
  const b = readFileSync(dir + f);
  const font = opentype.parse(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
  );
  const os2 = font.tables.os2,
    h = font.tables.hhea,
    u = font.unitsPerEm;
  const r = (v) => ((v / u) * 48).toFixed(1).padStart(5);
  const typo = os2.fsSelection & 128;
  const asc = typo ? os2.sTypoAscender : os2.usWinAscent;
  console.log(
    f.slice(0, 26).padEnd(27),
    "ascent win",
    r(os2.usWinAscent),
    "typo",
    r(os2.sTypoAscender),
    "hhea",
    r(h.ascender),
    "useTypo",
    !!typo,
    "| Fabric",
    (FABRIC * 48).toFixed(1),
    "=> Fabric off by",
    (FABRIC * 48 - (asc / u) * 48).toFixed(1),
    "px; line",
    (
      ((typo
        ? os2.sTypoAscender - os2.sTypoDescender + os2.sTypoLineGap
        : os2.usWinAscent +
          os2.usWinDescent +
          Math.max(
            0,
            h.lineGap -
              (os2.usWinAscent + os2.usWinDescent - (h.ascender - h.descender)),
          )) /
        u) *
      48
    ).toFixed(1),
    "vs Fabric",
    (1.13 * 1.16 * 48).toFixed(1),
  );
}

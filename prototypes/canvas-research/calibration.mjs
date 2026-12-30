// Writes the pictures for calibration/ and draws the test skin with render.js,
// to compare with a screenshot of the same skin in real Rainmeter.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const dir = new URL("./calibration/", import.meta.url).pathname;
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("pageerror", (e) => console.log(e.message));
await page.goto("http://localhost:1420/prototypes/canvas-research/libs.html");
const r = await page.evaluate(async () => {
  const at = "/prototypes/canvas-research/";
  const { setup } = await import(at + "setup.js");
  const { parseIni } = await import(at + "ini.js");
  const { drawSkin } = await import(at + "render.js");
  const { env } = await setup();
  document.fonts.add(
    await new FontFace(
      "JetBrains Mono",
      "url(/fonts/JetBrainsMono-Regular.ttf)",
    ).load(),
  );
  const skin = parseIni(
    await (await fetch(at + "calibration/EditorCheck/Check.ini")).text(),
  );
  const { photo, hand } = env.images;
  const c = document.createElement("canvas");
  [c.width, c.height] = [600, 440];
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 600, 440);
  drawSkin(g, skin, {
    images: { "#@#Images\\photo.png": photo, "#@#Images\\hand.png": hand },
    values: { Hand: 0.125 },
  });
  return { expected: c.toDataURL(), photo: photo.src, hand: hand.src };
});
const save = (f, u) =>
  writeFileSync(dir + f, Buffer.from(u.split(",")[1], "base64"));
save("expected.png", r.expected);
save("EditorCheck/@Resources/Images/photo.png", r.photo);
save("EditorCheck/@Resources/Images/hand.png", r.hand);
await browser.close();

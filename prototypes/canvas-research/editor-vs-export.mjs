// Runs the real editor (npm run dev on :1420), adds layers through its own
// methods, exports the INI, and redraws that INI with render.js.
// Left picture: what the editor shows. Right: what the exported file means.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const out = new URL("./shots/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const pub = new URL("../../public/", import.meta.url).pathname;
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1400, height: 800 },
  deviceScaleFactor: 1,
});
page.on("pageerror", (e) => console.log("page error:", e.message));
await page.route(/asset\.localhost/, (route) => {
  const file = decodeURIComponent(route.request().url()).split(/[\\/]/).pop();
  route.fulfill({
    body: readFileSync(`${pub}images/${file}`),
    contentType: "image/png",
    headers: { "access-control-allow-origin": "*" },
  });
});
await page.goto("http://localhost:1420");
await page.waitForTimeout(1500);

const result = await page.evaluate(async () => {
  const bytes = "/fonts/Abtera-Bold-BF67807e7509a7f.ttf";
  for (const [name, d] of [
    ["Abtera Bold", {}],
    ["Abtera", { weight: "700" }],
  ])
    document.fonts.add(await new FontFace(name, `url(${bytes})`, d).load());
  const { layerManager: lm } = await import("/src/services/LayerManager.ts");
  const { buildSkinIni } = await import("/src/services/SkinIniBuilder.ts");
  const { parseIni } = await import("/prototypes/canvas-research/ini.js");
  const { drawSkin } = await import("/prototypes/canvas-research/render.js");
  const canvas = lm.canvas;
  const bg = lm.getSkinBackground();
  const load = (src) =>
    new Promise((ok) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.onload = () => ok(i);
      i.src = src;
    });
  const last = () => lm.layers.at(-1);
  const at = (x, y) => [bg.left + x, bg.top + y];

  // One case per meter: build with the editor's own methods, then set what its
  // property panel sets.
  const Z = 2; // pictures at double size
  const cases = {
    text: async () => {
      await lm.addTextLayer("Hello There!", ...at(200, 150));
    },
    "text-rotated": async () => {
      await lm.addTextLayer("Hello There!", ...at(200, 150));
      last().fabricObject.set("angle", 30);
    },
    "text-rotated-origin-fixed": async () => {
      await lm.addTextLayer("Hello There!", ...at(150, 130));
      last().fabricObject.set({ originX: "left", originY: "top", angle: 30 });
    },
    "shape-rotated": async () => {
      lm.addShapeLayer("rect", { left: at(200, 150)[0], top: at(200, 150)[1] });
      last().fabricObject.set({ angle: 30, scaleX: 1.5 });
    },
    triangle: async () => {
      lm.addShapeLayer("triangle", {
        left: at(200, 150)[0],
        top: at(200, 150)[1],
      });
    },
    image: async () => {
      await lm.addImageLayer(...at(200, 150));
      last().fabricObject.set({ scaleX: 0.5, scaleY: 0.5, angle: 20 });
    },
    "image-stretched-rotated": async () => {
      await lm.addImageLayer(...at(200, 150));
      last().fabricObject.set({ scaleX: 1, scaleY: 0.4, angle: 30 });
    },
    rotator: async () => {
      await lm.addRotatorLayer(...at(200, 150));
      lm.removeLayer(lm.layers.at(-2).id);
    },
    "rotator-resized": async () => {
      await lm.addRotatorLayer(...at(200, 150));
      lm.removeLayer(lm.layers.at(-2).id);
      last().fabricObject.set({ scaleX: 2, scaleY: 2 });
    },
    bar: async () => {
      await lm.addBarLayer(...at(100, 125));
      last().measure = "bar-cpu";
    },
    "rotator-pivot": async () => {
      await lm.addRotatorLayer(...at(200, 150));
      lm.removeLayer(lm.layers.at(-2).id);
      last().fabricObject.set("angle", 60);
      for (const p of last().properties) {
        if (p.property === "offsetY") p.value = "40";
        if (p.property === "startAngle") p.value = "60";
      }
    },
  };

  const results = {};
  for (const [name, build] of Object.entries(cases)) {
    lm.clearLayers();
    await build();
    const { ini, imagesToCopy } = buildSkinIni(
      lm.layers,
      bg,
      [],
      { name, author: "", version: "", description: "" },
      false,
    );
    canvas.discardActiveObject();
    lm.layers.forEach((l) => l.UIElements.set("visible", false));
    canvas.setViewportTransform([Z, 0, 0, Z, -bg.left * Z, -bg.top * Z]);
    bg.set("visible", false);
    const w = Math.round(bg.width) * Z,
      h = Math.round(bg.height) * Z;
    const old = canvas.backgroundColor;
    canvas.backgroundColor = "#ffffff";
    canvas.renderAll();
    const mk = () => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, w, h);
      return [c, g];
    };
    const [a, ga] = mk();
    ga.drawImage(canvas.lowerCanvasEl, 0, 0, w, h, 0, 0, w, h);
    canvas.backgroundColor = old;
    bg.set("visible", true);
    const [b, gb] = mk();
    const images = {};
    for (const [i, p] of imagesToCopy.entries())
      images[`#@#Images/${i}.png`] = await load(
        "/images/" + p.split(/[\\/]/).pop(),
      );
    const skin = parseIni(ini);
    const values = Object.fromEntries(
      skin.meters.map((m) => [m.name, m.meter === "Bar" ? 0.75 : 0]),
    );
    gb.scale(Z, Z);
    drawSkin(gb, skin, { images, values, texts: {} });
    // Where the ink is, to measure the shift.
    const ink = (g) => {
      const d = g.getImageData(0, 0, w, h).data;
      let [l, t, r, bt] = [w, h, 0, 0];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (d[i] + d[i + 1] + d[i + 2] < 600) {
            l = Math.min(l, x);
            r = Math.max(r, x + 1);
            t = Math.min(t, y);
            bt = Math.max(bt, y + 1);
          }
        }
      return [l, t, r - l, bt - t].map((v) => v / Z);
    };
    results[name] = {
      editor: ink(ga),
      exported: ink(gb),
      a: a.toDataURL(),
      b: b.toDataURL(),
      ini: ini.slice(ini.indexOf("[Variables]")),
    };
  }
  return results;
});
for (const [name, r] of Object.entries(result)) {
  console.log(
    name.padEnd(24),
    "editor x,y,w,h",
    r.editor.join(","),
    "| exported",
    r.exported.join(","),
  );
  writeFileSync(
    `${out}${name}-editor.png`,
    Buffer.from(r.a.split(",")[1], "base64"),
  );
  writeFileSync(
    `${out}${name}-export.png`,
    Buffer.from(r.b.split(",")[1], "base64"),
  );
}
console.log(result["text"].ini);
await browser.close();

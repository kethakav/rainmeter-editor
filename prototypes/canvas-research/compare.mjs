// The demo skin drawn six ways; saves pictures and counts differing pixels
// against render.js. Then drives editor.js with a mouse and with touch.
// Usage: node compare.mjs <folder with node_modules/konva and node_modules/fabric> [2]
// A second argument of 2 draws double-size pictures for reading; the pixel
// counts in the report are from size 1.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const libs = process.argv[2];
const Z = Number(process.argv[3] || 1);
const out = new URL("./shots/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const base = "http://localhost:1420/prototypes/canvas-research/";
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 420, height: 320 },
  deviceScaleFactor: Z,
});
page.on("pageerror", (e) => console.log("page error:", e.message));
await page.route(/libs\//, (r) =>
  r.fulfill({
    contentType: "text/javascript",
    body: readFileSync(
      `${libs}/node_modules/${r.request().url().split("libs/")[1]}`,
    ),
  }),
);
await page.goto(base + "libs.html");
await page.addScriptTag({ url: "/libs/konva/konva.min.js" });
await page.addScriptTag({ url: "/libs/fabric/dist/index.min.js" });

async function shot(kind) {
  await page.evaluate(
    async ([kind, Z]) => {
      const [{ setup }, n, h] = await Promise.all(
        ["setup.js", "natives.js", "hosts.js"].map(
          (f) => import("/prototypes/canvas-research/" + f),
        ),
      );
      const { skin, env, drawSkin } = await setup();
      document.body.innerHTML =
        kind === "konva-native" ||
        kind === "konva-host" ||
        kind === "svg-native"
          ? '<div id="h" style="width:400px;height:300px;background:#fff"></div>'
          : `<canvas id="h" width="${400 * Z}" height="${300 * Z}" style="display:block;background:#fff;width:400px"></canvas>`;
      const el = document.getElementById("h");
      if (kind === "own") {
        const g = el.getContext("2d");
        g.scale(Z, Z);
        drawSkin(g, skin, env);
      }
      if (kind === "fabric-native") await n.fabricNative(fabric, el, skin, env);
      if (kind === "konva-native") n.konvaNative(Konva, el, skin, env);
      if (kind === "svg-native") n.svgNative(el, skin, env);
      if (kind === "fabric-host") h.fabricHost(fabric, el, skin, env);
      if (kind === "konva-host") h.konvaHost(Konva, el, skin, env);
    },
    [kind, Z],
  );
  await page.waitForTimeout(150);
  return page.screenshot({
    path: `${out}${kind}.png`,
    clip: { x: 0, y: 0, width: 400, height: 300 },
  });
}
const own = (await shot("own")).toString("base64");
for (const kind of [
  "fabric-native",
  "konva-native",
  "svg-native",
  "fabric-host",
  "konva-host",
]) {
  const other = (await shot(kind)).toString("base64");
  const [n, areas] = await page.evaluate(
    async ([a, b]) => {
      const px = async (s) => {
        const i = new Image();
        i.src = "data:image/png;base64," + s;
        await i.decode();
        const c = new OffscreenCanvas(400, 300).getContext("2d");
        c.drawImage(i, 0, 0);
        return c.getImageData(0, 0, 400, 300).data;
      };
      const [p, q] = [await px(a), await px(b)];
      const zones = {
        tilted: [35, 15, 185, 150],
        photo: [186, 16, 286, 116],
        dial: [288, 14, 388, 114],
        note: [28, 148, 250, 226],
        bar: [28, 248, 272, 266],
        badge: [290, 160, 380, 250],
      };
      let n = 0;
      const z = Object.fromEntries(Object.keys(zones).map((k) => [k, 0]));
      for (let i = 0; i < p.length; i += 4)
        if (
          Math.max(...[0, 1, 2].map((k) => Math.abs(p[i + k] - q[i + k]))) > 24
        ) {
          n++;
          const [x, y] = [(i / 4) % 400, (i / 4 / 400) | 0];
          for (const [k, [l, t, r, b]] of Object.entries(zones))
            if (x >= l && x < r && y >= t && y < b) {
              z[k]++;
              break;
            }
        }
      return [n, z];
    },
    [own, other],
  );
  console.log(
    kind.padEnd(14),
    String(n).padStart(5),
    "pixels differ",
    JSON.stringify(areas),
  );
}

// Speed: 200 meters, whole skin redrawn.
console.log(
  "own renderer, 207 meters redrawn:",
  await page.evaluate(async () => {
    const { setup } = await import("/prototypes/canvas-research/setup.js");
    const { skin, env, drawSkin } = await setup();
    const one = skin.meters.filter((m) => !m.container && m.name !== "Window");
    skin.meters = Array.from(
      { length: 200 },
      (_, i) => one[i % one.length],
    ).concat(skin.meters.slice(0, 7));
    const g = document.createElement("canvas").getContext("2d");
    const t = performance.now();
    for (let i = 0; i < 30; i++) {
      drawSkin(g, skin, env);
      g.getImageData(0, 0, 1, 1);
    }
    return ((performance.now() - t) / 30).toFixed(1) + " ms";
  }),
);

// Handles.
const show = (label, v) => console.log(label.padEnd(34), JSON.stringify(v));
async function drive(ctxOptions, touch) {
  const c = await browser.newContext(ctxOptions);
  const p = await c.newPage();
  p.on("pageerror", (e) => console.log("page error:", e.message));
  await p.goto(base + "index.html");
  await p.waitForFunction(() => window.ready);
  const cdp = await c.newCDPSession(p);
  const o = await p.locator("#own").boundingBox();
  const go = async (x1, y1, x2, y2) => {
    const at = (k) => ({
      x: o.x + x1 + (x2 - x1) * k,
      y: o.y + y1 + (y2 - y1) * k,
    });
    if (touch) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [at(0)],
      });
      for (const k of [0.3, 0.6, 1])
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [at(k)],
        });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    } else {
      await p.mouse.move(at(0).x, at(0).y);
      await p.mouse.down();
      for (const k of [0.3, 0.6, 1]) await p.mouse.move(at(k).x, at(k).y);
      await p.mouse.up();
    }
  };
  const get = (name, ...keys) =>
    p.evaluate(
      ([n, k]) => k.map((x) => skin.meters.find((m) => m.name === n)[x]),
      [name, keys],
    );
  const name = touch ? "touch" : "mouse";
  await go(100, 180, 107, 171);
  show(`${name}: drag note +7,-9`, await get("Note", "x", "y"));
  let h = await p.evaluate(() =>
    ed.handles().points.find((q) => q.hx === 1 && q.hy === 1),
  );
  await go(h.x, h.y, h.x - 40, h.y + 11);
  show(`${name}: resize note -40,+11`, await get("Note", "w", "h"));
  await go(70, 95, 70, 95);
  h = await p.evaluate(() =>
    ed.handles().points.find((q) => q.role === "turn"),
  );
  await go(h.x, h.y, h.x + 30, h.y + 30);
  show(`${name}: turn text`, [
    await p.evaluate(() => ed.selected.name),
    await get("Tilted", "angle"),
  ]);
  if (!touch)
    await p.screenshot({
      path: `${out}handles.png`,
      clip: { x: o.x, y: o.y, width: 400, height: 300 },
    });
  await p.evaluate(() => ed.select("Hand"));
  h = await p.evaluate(() =>
    ed.handles().points.find((q) => q.role === "pivot"),
  );
  await go(h.x, h.y, h.x + 12, h.y - 6);
  show(
    `${name}: move rotator pivot`,
    await get("Hand", "x", "y", "offsetx", "offsety"),
  );
  await p.evaluate(() => {
    for (let i = 0; i < 9; i++) ed.undo();
  });
  show(`${name}: after undo`, [
    await get("Note", "x", "y", "w", "h"),
    await get("Tilted", "angle"),
    await get("Hand", "x", "offsetx"),
  ]);
  await go(150, 257, 175, 200);
  show(`${name}: bar dragged, snapped?`, await get("Load", "x", "y"));
  if (!touch) {
    await p.evaluate(() => ed.select("Tilted"));
    await p.mouse.dblclick(o.x + 100, o.y + 90);
    await p.keyboard.type("Edited ");
    show("mouse: typed into text", await get("Tilted", "text"));
    await p.keyboard.press("Control+A");
    await p.screenshot({ path: `${out}text-edit.png` });
  }
  await c.close();
}
await Promise.all([
  drive({ viewport: { width: 900, height: 800 }, deviceScaleFactor: Z }, false),
  drive(
    {
      viewport: { width: 420, height: 800 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    },
    true,
  ),
]);
await browser.close();

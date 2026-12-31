const { chromium } = require("playwright");
const fs = require("fs");
const D = __dirname;
(async () => {
  const b = await chromium.launch();
  const run = async () => {
    const p = await b.newPage({ viewport: { width: 1400, height: 850 } });
    p.on("pageerror", (e) => console.log("ERR", e.message));
    await p.goto("http://localhost:1420");
    await p.waitForTimeout(1300);
    const r = await p.evaluate(async () => {
      const { layerManager: l } = await import("/src/services/LayerManager.ts");
      const { buildSkinIni } = await import("/src/services/SkinIniBuilder.ts");
      const { drawMeter } = await import("/src/meters/index.ts");
      const { getImage } = await import("/src/services/imageCache.ts");
      const { localFontManager: fm } =
        await import("/src/services/LocalFontManager.ts");
      const { SingleFontLoad } =
        await import("/src/services/singleFontLoad.ts");
      const { parseIni } = await import("/prototypes/canvas-research/ini.js");
      const { drawSkin } =
        await import("/prototypes/canvas-research/render.js");
      const fonts = await fm.scanLocalFonts();
      const out = {};
      for (const f of fonts) await SingleFontLoad(f.name);
      for (const f of fonts) {
        const w =
          /bold/i.test(f.subfamily) && !/extra|semi/i.test(f.subfamily)
            ? "700"
            : "400";
        document.fonts.add(
          await new FontFace(f.familyName, `url(/fonts/${f.src})`, {
            weight: w,
            style: /italic/i.test(f.subfamily) ? "italic" : "normal",
          }).load(),
        );
      }
      const set = (v) => l.updateMeter(l.selectedIds[0], v);
      const cases = {
        text: async () => {
          await l.addTextLayer("Hello There!", 60, 60);
        },
        "text turned, 2 lines": async () => {
          await l.addTextLayer("Hello\nThere!", 160, 60);
          set({ angle: 30, fontSize: 33 });
        },
        "text ColorTube": async () => {
          await l.addTextLayer("Hxg", 60, 60);
          set({
            font: fonts.find((f) => /colortube/i.test(f.src)).name,
            fontSize: 48,
          });
        },
        ...Object.fromEntries(
          [
            ["center", 0],
            ["right", 0],
            ["center", 30],
            ["right", -40],
          ].map(([align, angle]) => [
            "text " + align + " " + angle,
            async () => {
              await l.addTextLayer("Hello\nThere you", 200, 120);
              set({ align, angle });
            },
          ]),
        ),
        image: async () => {
          await l.addImageLayer(200, 150);
          set({ w: 128, h: 128, x: 136, y: 86 });
        },
        "image crop": async () => {
          await l.addImageLayer(200, 150);
          set({
            w: 180,
            h: 120,
            x: 110,
            y: 90,
            cropX: 60,
            cropY: 80,
            cropW: 180,
            cropH: 120,
          });
        },
        "image crop, turned, tint": async () => {
          await l.addImageLayer(200, 150);
          set({
            w: 120,
            h: 80,
            x: 140,
            y: 110,
            cropX: 60,
            cropY: 80,
            cropW: 180,
            cropH: 120,
            angle: 25,
            tintColor: "#ff8040",
            opacity: 0.7,
          });
        },
        "image grey, tint": async () => {
          await l.addImageLayer(200, 150);
          set({
            w: 200,
            h: 200,
            x: 100,
            y: 50,
            angle: 15,
            greyscale: true,
            tintColor: "#40c0ff",
            opacity: 0.6,
          });
        },
        "image crop, stretched, turned": async () => {
          await l.addImageLayer(200, 150);
          set({
            w: 200,
            h: 60,
            x: 100,
            y: 120,
            cropX: 60,
            cropY: 80,
            cropW: 180,
            cropH: 120,
            angle: -35,
          });
        },
        "image turned": async () => {
          await l.addImageLayer(200, 150);
          set({ w: 128, h: 128, x: 136, y: 86, angle: 20 });
        },
        "image stretched, turned": async () => {
          await l.addImageLayer(200, 150);
          set({ w: 256, h: 100, x: 72, y: 100, angle: 30 });
        },
        "rotator, pivot moved, turned": async () => {
          await l.addRotatorLayer(200, 150);
          set({ offsetY: 40, startAngle: 60 });
        },
        bar: async () => {
          l.addBarLayer(100, 120);
        },
        "bar up": async () => {
          l.addBarLayer(100, 120);
          set({ w: 40, h: 120, orientation: "vertical" });
        },
        "rect turned": async () => {
          l.addShapeLayer("rect", 200, 150);
          set({ w: 150, angle: 30, radius: 12 });
        },
        circle: async () => {
          l.addShapeLayer("circle", 200, 150);
          set({ h: 51 });
        },
        triangle: async () => {
          l.addShapeLayer("triangle", 200, 150);
          set({ angle: 40 });
        },
        line: async () => {
          l.addShapeLayer("line", 200, 150);
          set({ angle: 25 });
        },
      };
      for (const [name, make] of Object.entries(cases)) {
        l.layers = [];
        l.select([]);
        await make();
        const stretched = name.includes("stretched");
        const { ini, imagesToCopy } = buildSkinIni(
          l.layers,
          l.skin,
          fonts,
          { name: "", author: "", version: "", description: "" },
          true,
          () => stretched,
        );
        const mk = () => {
          const c = document.createElement("canvas");
          c.width = 400;
          c.height = 300;
          const g = c.getContext("2d", { willReadFrequently: true });
          g.fillStyle = "#fff";
          g.fillRect(0, 0, 400, 300);
          return g;
        };
        const a = mk(),
          e = mk();
        for (const x of l.layers) drawMeter(a, x.meter, getImage(x.imageSrc));
        const images = Object.fromEntries(
          imagesToCopy.map((s, i) => [`#@#Images/${i}.png`, getImage(s)]),
        );
        const sk = parseIni(ini);
        drawSkin(e, sk, {
          images,
          values: Object.fromEntries(
            sk.meters.map((m) => [m.name, m.meter === "Bar" ? 0.75 : 0]),
          ),
          texts: {},
        });
        const [p, q] = [a, e].map((g) => g.getImageData(0, 0, 400, 300).data);
        let d = 0,
          ink = 0;
        for (let i = 0; i < p.length; i += 4) {
          const t = Math.max(
            ...[0, 1, 2].map((k) => Math.abs(p[i + k] - q[i + k])),
          );
          if (t > 60) d++;
          if (p[i] + p[i + 1] + p[i + 2] < 700) ink++;
        }
        out[name] = `${d} of ${ink}`;
      }
      return out;
    });
    for (const [k, v] of Object.entries(r))
      console.log(k.padEnd(32), v, "pixels differ");
  };
  const phone = async () => {
    const c = await b.newContext({
      viewport: { width: 390, height: 800 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });
    const p = await c.newPage();
    p.on("pageerror", (e) => console.log("ERR", e.message));
    await p.goto("http://localhost:1420");
    await p.waitForTimeout(1300);
    const t = await c.newCDPSession(p);
    const L = (f) =>
      p.evaluate(
        `(async()=>{const {layerManager:l}=await import("/src/services/LayerManager.ts");return (${f})(l)})()`,
      );
    await L("l=>{l.addShapeLayer('rect',200,150)}");
    await p.waitForTimeout(200);
    const cb = await p.locator("canvas").boundingBox();
    const vh = cb.height - 90,
      z = Math.min(1, Math.min(cb.width / 400, vh / 300) * 0.85);
    const at = (x, y) => ({
      x: cb.x + (cb.width - 400 * z) / 2 + x * z,
      y: cb.y + (vh - 300 * z) / 2 + y * z,
    });
    const touch = (type, ...pts) =>
      t.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: pts.map((q, i) => ({ ...q, id: i })),
      });
    await touch("touchStart", at(200, 150));
    for (const k of [10, 25, 40])
      await touch("touchMove", at(200 + k, 150 + k));
    await touch("touchEnd");
    console.log(
      "touch drag",
      await L("l=>[l.layers[0].meter.x,l.layers[0].meter.y]"),
    );
    await touch("touchStart", at(60, 60));
    await touch("touchStart", at(60, 60), at(160, 60));
    for (const k of [20, 60, 100])
      await touch("touchMove", at(60, 60), at(160 + k, 60));
    await touch("touchEnd");
    await p.waitForTimeout(150);
    console.log(
      "pinch zoom",
      z.toFixed(2),
      "->",
      await p
        .getByText(/^\d+%$/)
        .first()
        .innerText()
        .catch(() => "?"),
      "layer unmoved",
      await L("l=>l.layers[0].meter.x"),
    );
    await p.screenshot({ path: D + "/shots/phone.png" });
  };
  await Promise.all([run(), phone()]);
  await b.close();
})().catch((e) => {
  console.log(e);
  process.exit(1);
});

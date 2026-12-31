const { chromium } = require("playwright");
const fs = require("fs");
const D = __dirname;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 850 } });
  let bad = 0;
  p.on("pageerror", (e) => {
    bad++;
    console.log("PAGEERR", e.message);
  });
  p.on(
    "console",
    (m) =>
      ["error", "warning"].includes(m.type()) &&
      console.log("console", m.text().slice(0, 200)),
  );
  await p.goto("http://localhost:1420");
  await p.waitForTimeout(1500);
  const L = (f) =>
    p.evaluate(
      `(async()=>{const {layerManager:l}=await import("/src/services/LayerManager.ts");return (${f})(l)})()`,
    );
  const eq = (n, a, x) => {
    const ok = JSON.stringify(a) === JSON.stringify(x);
    if (!ok) bad++;
    console.log(
      ok ? "ok  " : "FAIL",
      n,
      JSON.stringify(a),
      ok ? "" : "want " + JSON.stringify(x),
    );
  };
  const cb = await p.locator("canvas").boundingBox();
  const // The skin is centered between the side panels, which differ by 4px.
    ox = cb.x + (cb.width - 400) / 2 - 2,
    oy = cb.y + (cb.height - 90 - 300) / 2;
  const at = (x, y) => [ox + x, oy + y];
  const click = (x, y, o) => p.mouse.click(...at(x, y), o);
  const drag = async (x1, y1, x2, y2) => {
    await p.mouse.move(...at(x1, y1));
    await p.mouse.down();
    await p.mouse.move(...at((x1 + x2) / 2, (y1 + y2) / 2), { steps: 3 });
    await p.mouse.move(...at(x2, y2), { steps: 3 });
    await p.mouse.up();
  };
  const m = (n, ...k) =>
    L(
      `l=>{const x=l.layers.find(a=>a.name==="${n}").meter;return ${JSON.stringify(k)}.map(q=>x[q])}`,
    );
  const wait = (ms) => p.waitForTimeout(ms);
  await p.keyboard.press("b");
  await click(30, 230);
  eq("bar added", await m("Bar1", "x", "y", "w", "h"), [30, 230, 200, 50]);
  await p.keyboard.press("s");
  await click(330, 70);
  eq(
    "rect added",
    await m("Rectangle1", "x", "y", "w", "h"),
    [280, 20, 100, 100],
  );
  await drag(380, 120, 360, 90);
  eq(
    "resize corner",
    await m("Rectangle1", "x", "y", "w", "h"),
    [280, 20, 80, 70],
  );
  await drag(320, -6, 390, 55);
  console.log("angle", await m("Rectangle1", "angle"));
  await p.fill("#shape-rotation", "30");
  eq("panel angle", await m("Rectangle1", "angle"), [30]);
  await p.keyboard.press("Enter");
  await p.keyboard.press("t");
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press("t");
  await click(40, 40);
  await wait(400);
  eq("text", await m("Text1", "x", "y", "text", "color"), [
    40,
    40,
    "Hello There!",
    "#000000",
  ]);
  await p.mouse.dblclick(...at(70, 55));
  await p.keyboard.type("Two");
  await p.keyboard.press("Enter");
  await p.keyboard.type("lines");
  await wait(100);
  await p.screenshot({
    path: D + "/shots/edit.png",
    clip: { x: ox - 40, y: oy - 40, width: 480, height: 390 },
  });
  await p.keyboard.press("Escape");
  eq("typed", await m("Text1", "text"), ["Two\nlines"]);
  await p.fill("#text-rotation", "20");
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press("r");
  await click(200, 160);
  await wait(500);
  eq(
    "rotator",
    await L(
      "l=>l.layers.slice(-2).map(x=>[x.name,x.meter.x,x.meter.y,x.meter.w])",
    ),
    [
      ["Image1", 132, 92, 137],
      ["Rotator1", 150, 110, 100],
    ],
  );
  await drag(200, 160, 200, 185);
  eq(
    "pivot drag",
    await m("Rotator1", "x", "y", "offsetX", "offsetY"),
    [150, 110, 0, 25],
  );
  await p.fill("#rotator-start-angle", "45");
  await wait(100);
  await p.screenshot({ path: D + "/shots/all.png" });
  await wait(500);
  const before = await L("l=>JSON.stringify(l.getProjectSnapshot())");
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press("Control+z");
  await wait(300);
  eq(
    "undo keeps selection",
    await L(
      "l=>[l.getSelectedLayer()?.name,l.layers.find(a=>a.name==='Rotator1').meter.startAngle]",
    ),
    ["Rotator1", 0],
  );
  await p.keyboard.press("Control+y");
  await wait(300);
  eq(
    "redo",
    (await L("l=>JSON.stringify(l.getProjectSnapshot())")) === before,
    true,
  );
  await p.keyboard.press("Escape");
  eq("esc", await L("l=>l.selectedIds.length"), 0);
  await drag(-30, -30, 430, 330);
  eq("marquee", await L("l=>l.selectedIds.length"), 5);
  const x0 = await L("l=>l.layers.map(a=>a.meter.x)");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("Shift+ArrowRight");
  eq(
    "nudge all",
    await L("l=>l.layers.map(a=>a.meter.x)"),
    x0.map((v) => v + 11),
  );
  await p.screenshot({ path: D + "/shots/multi.png" });
  await p.keyboard.press("Escape");
  await click(100, 255);
  await p.keyboard.down("Shift");
  await click(330, 60);
  await p.keyboard.up("Shift");
  eq("shift add", await L("l=>l.getSelectedLayers().map(a=>a.name)"), [
    "Bar1",
    "Rectangle1",
  ]);
  await p.keyboard.press("Escape");
  await drag(100, 255, 62, 260);
  eq("snap to skin edge", await m("Bar1", "x"), [0]);
  await p.keyboard.down("Control");
  await p.mouse.move(...at(200, 150));
  await p.mouse.wheel(0, -400);
  await p.keyboard.up("Control");
  await wait(100);
  await p.keyboard.press("Control+0");
  await wait(100);
  await p.keyboard.down("Space");
  await drag(200, 150, 230, 170);
  await p.keyboard.up("Space");
  await p.keyboard.press("Control+0");
  await wait(100);
  await click(100, 255);
  await p.keyboard.press("Delete");
  eq("delete", await L("l=>l.layers.map(a=>a.name).includes('Bar1')"), false);
  await wait(900);
  await p.reload();
  await wait(1800);
  eq("autosave", await L("l=>l.layers.length"), 4);
  for (const v of [1, 2, 3]) {
    const t = fs.readFileSync(
      `${__dirname}/../../src/services/__fixtures__/project-v${v}.rmproj`,
      "utf8",
    );
    await p.evaluate(async (t) => {
      const { parseProject } =
        await import("/src/services/ProjectSerializer.ts");
      const { layerManager: l } = await import("/src/services/LayerManager.ts");
      await l.loadProject(parseProject(t));
    }, t);
    eq("open v" + v, await L("l=>[l.layers.length,l.hasUnsavedChanges()]"), [
      6,
      false,
    ]);
  }
  await wait(200);
  await p.screenshot({ path: D + "/shots/v3.png" });
  // real export through the UI
  await p.getByRole("button", { name: "Export" }).first().click();
  await wait(300);
  await p.screenshot({ path: D + "/shots/export.png" });
  console.log(bad ? "FAILURES " + bad : "ALL OK");
  await b.close();
})().catch((e) => {
  console.log(e);
  process.exit(1);
});

// Snapshot tests for Rainmeter INI generation.
//
// Each test builds layers with plain stub objects that carry only the Fabric
// properties the exporter reads, then compares the generated skin.ini against a
// committed file in __snapshots__/. When an export change is intentional, run
// `npm test -- -u` and review the .ini diffs before committing.
import { describe, expect, it } from "vitest";
import {
  buildSkinIni,
  ExportFont,
  ExportLayer,
  SkinBackgroundBounds,
} from "./SkinIniBuilder";
import { newBar } from "@/meters/bar";
import { BAR_MEASURES, ROTATOR_MEASURES, TEXT_MEASURES } from "./measures";

const metadata = {
  name: "Test Skin",
  author: "Tester",
  version: "1.0",
  description: "Snapshot fixture",
};

// Skin background at (400, 200), 400x300: same defaults as LayerManager.
const background: SkinBackgroundBounds = {
  left: 400,
  top: 200,
  width: 400,
  height: 300,
};

const fonts: ExportFont[] = [
  {
    name: "Nestor Bold",
    familyName: "Nestor",
    subfamily: "Bold",
    src: "NestorTest-Bold.otf",
    path: "C:/fonts/NestorTest-Bold.otf",
  },
];

const snap = (name: string) => `./__snapshots__/${name}.ini`;

function textLayer(
  name: string,
  measure: string,
  overrides: Record<string, unknown> = {},
): ExportLayer {
  return {
    name,
    type: "text",
    measure,
    imageSrc: "",
    properties: [],
    fabricObject: {
      left: 450,
      top: 250,
      angle: 0,
      fill: "#ff8000",
      opacity: 1,
      fontSize: 24,
      fontFamily: "Arial",
      text: "Hello",
      ...overrides,
    },
  };
}

function rotatorLayer(name: string, measure: string): ExportLayer {
  return {
    name,
    type: "rotator",
    measure,
    imageSrc: "C:/images/hand.png",
    properties: [
      { property: "offsetX", value: "0" },
      { property: "offsetY", value: "-10" },
      { property: "startAngle", value: "0" },
      { property: "rotationAngle", value: "360" },
    ],
    fabricObject: {
      left: 600,
      top: 350,
      width: 20,
      height: 100,
      scaleX: 1,
      scaleY: 1,
      angle: 0,
    },
  };
}

function barLayer(
  name: string,
  measure: string,
  overrides: Partial<ReturnType<typeof newBar>> = {},
): ExportLayer {
  return {
    name,
    type: "bar",
    measure,
    imageSrc: "",
    properties: [],
    fabricObject: {
      meter: {
        ...newBar(420, 400),
        w: 300,
        h: 10,
        solidColor: "#333333",
        barColor: "#00ff00",
        barOpacity: 0.5,
        ...overrides,
      },
    },
  };
}

function shapeLayer(
  name: string,
  shapeType: string,
  overrides: Record<string, unknown> = {},
): ExportLayer {
  const obj = {
    left: 500,
    top: 300,
    width: 80,
    height: 40,
    scaleX: 1,
    scaleY: 1,
    angle: 0,
    fill: "#0000ff",
    stroke: "#000000",
    strokeWidth: 0,
    opacity: 1,
    rx: 0,
    ry: 0,
    ...overrides,
  };
  return {
    name,
    type: "shape",
    measure: "",
    imageSrc: "",
    properties: [{ property: "shapeType", value: shapeType }],
    // Shapes use originX/Y "center", so left/top is the center point.
    fabricObject: {
      ...obj,
      getCenterPoint: () => ({ x: obj.left, y: obj.top }),
    },
  };
}

describe("buildSkinIni", () => {
  it("exports an empty skin", async () => {
    const { ini, fontsToCopy, imagesToCopy } = buildSkinIni(
      [],
      background,
      [],
      metadata,
      false,
    );
    expect(fontsToCopy).toEqual([]);
    expect(imagesToCopy).toEqual([]);
    await expect(ini).toMatchFileSnapshot(snap("empty"));
  });

  it("adds mouse-scroll resize actions when enabled", async () => {
    const { ini } = buildSkinIni([], background, [], metadata, true);
    await expect(ini).toMatchFileSnapshot(snap("scroll-resize"));
  });

  it("exports custom text with local and fallback fonts", async () => {
    const { ini, fontsToCopy } = buildSkinIni(
      [
        textLayer("LocalFont", "custom-text", {
          fontFamily: "Nestor Bold",
          text: "Bold local font",
        }),
        textLayer("ItalicFallback", "custom-text", {
          fontFamily: "Segoe UI Italic",
          angle: 90,
          fill: "#123456",
          opacity: 0.5,
        }),
      ],
      background,
      fonts,
      metadata,
      false,
    );
    expect(fontsToCopy).toEqual(["NestorTest-Bold.otf"]);
    await expect(ini).toMatchFileSnapshot(snap("text-custom"));
  });

  it("exports the default black text color as 0,0,0", () => {
    const layer = textLayer("Text1", "custom-text", { fill: "black" });
    const { ini } = buildSkinIni([layer], null, [], metadata, false);
    expect(ini).toContain("FontColor=0,0,0,255");
  });

  it("exports every text measure", async () => {
    const measures = TEXT_MEASURES.map((m) => m.id);
    const layers = measures.map((m, i) =>
      textLayer(`Text${i}`, m, { top: 210 + i * 5 }),
    );
    const { ini } = buildSkinIni(layers, background, fonts, metadata, false);
    // Every layer gets a meter section.
    for (let i = 0; i < measures.length; i++) {
      expect(ini).toContain(`[Text${i}]\nMeter=String`);
    }
    await expect(ini).toMatchFileSnapshot(snap("text-measures"));
  });

  it("exports a rotated image and de-duplicates image copies", async () => {
    const image = (name: string, angle: number): ExportLayer => ({
      name,
      type: "image",
      measure: "",
      imageSrc: "C:/images/logo.png",
      properties: [],
      fabricObject: {
        left: 600,
        top: 350,
        width: 100,
        height: 50,
        scaleX: 2,
        scaleY: 2,
        angle,
      },
    });
    const { ini, imagesToCopy } = buildSkinIni(
      [image("Logo", 0), image("LogoRotated", 45)],
      background,
      [],
      metadata,
      false,
    );
    expect(imagesToCopy).toEqual(["C:/images/logo.png"]);
    await expect(ini).toMatchFileSnapshot(snap("image"));
  });

  it("exports every rotator measure", async () => {
    const measures = ROTATOR_MEASURES.map((m) => m.id);
    const layers = measures.map((m, i) => rotatorLayer(`Rotator${i}`, m));
    const { ini, imagesToCopy } = buildSkinIni(
      layers,
      background,
      [],
      metadata,
      false,
    );
    expect(imagesToCopy).toEqual(["C:/images/hand.png"]);
    for (let i = 0; i < measures.length; i++) {
      expect(ini).toContain(`[Rotator${i}]\nMeter=Rotator`);
    }
    await expect(ini).toMatchFileSnapshot(snap("rotator-measures"));
  });

  it("exports bar measures", async () => {
    const { ini } = buildSkinIni(
      [barLayer("CpuBar", "bar-cpu"), barLayer("DiskBar", "bar-disk")],
      background,
      [],
      metadata,
      false,
    );
    await expect(ini).toMatchFileSnapshot(snap("bar-measures"));
  });

  it("exports vertical, flipped and fractional bars", () => {
    const { ini } = buildSkinIni(
      [
        barLayer("Tall", "bar-cpu", {
          orientation: "vertical",
          flip: true,
          x: 420.6,
          w: 10.4,
        }),
      ],
      background,
      [],
      metadata,
      false,
    );
    expect(ini).toContain("BarOrientation=Vertical\nFlip=1\n");
    expect(ini).toContain("X=(21 * #Scale#)");
    expect(ini).toContain("W=(10 * #Scale#)");
  });

  it("exports every shape type", async () => {
    const { ini } = buildSkinIni(
      [
        shapeLayer("Rect", "rect", { rx: 6, ry: 6 }),
        shapeLayer("RectStroked", "rect", {
          strokeWidth: 2,
          stroke: "rgba(255,0,0,0.5)",
          angle: 30,
        }),
        shapeLayer("Circle", "circle", { width: 50, height: 50 }),
        shapeLayer("Triangle", "triangle", { fill: "rgba(0,128,0,0.25)" }),
        shapeLayer("Line", "line", { strokeWidth: 3, height: 0 }),
      ],
      background,
      [],
      metadata,
      false,
    );
    await expect(ini).toMatchFileSnapshot(snap("shapes"));
  });

  it("has unique measure IDs", () => {
    const ids = [...TEXT_MEASURES, ...ROTATOR_MEASURES, ...BAR_MEASURES].map(
      (m) => m.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("skips layers with an unknown measure", () => {
    const { ini } = buildSkinIni(
      [textLayer("Unknown", "does-not-exist")],
      background,
      [],
      metadata,
      false,
    );
    expect(ini).not.toContain("[Unknown]");
  });
});

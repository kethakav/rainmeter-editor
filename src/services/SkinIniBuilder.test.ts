// Snapshot tests for Rainmeter INI generation.
//
// Each test builds layers with plain stub objects that carry only the Fabric
// properties the exporter reads, then compares the generated skin.ini against a
// committed file in __snapshots__/. When an export change is intentional, run
// `npm test -- -u` and review the .ini diffs before committing.
import { describe, expect, it } from "vitest";
import { buildSkinIni, ExportFont, ExportLayer } from "./SkinIniBuilder";
import type { Meter } from "@/meters";
import { newBar } from "@/meters/bar";
import { newImage } from "@/meters/image";
import { newRotator } from "@/meters/rotator";
import { newShape, ShapeMeter } from "@/meters/shape";
import { newText, TextMeter } from "@/meters/text";
import type { ShapeSubType } from "@/types/layers";
import { sampleText } from "./sampleText";
import { BAR_MEASURES, ROTATOR_MEASURES, TEXT_MEASURES } from "./measures";

const metadata = {
  name: "Test Skin",
  author: "Tester",
  version: "1.0",
  description: "Snapshot fixture",
};

const skin = { width: 400, height: 300 };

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

const layer = (
  name: string,
  meter: Meter,
  measure = "",
  imageSrc = "",
): ExportLayer => ({ name, meter, measure, imageSrc });

const textLayer = (
  name: string,
  measure: string,
  overrides: Partial<TextMeter> = {},
) =>
  layer(
    name,
    { ...newText(50, 50, "Hello", "Arial"), color: "#ff8000", ...overrides },
    measure,
  );

const HAND = "C:/images/hand.png";
const handSize = { width: 20, height: 100 };

const rotatorLayer = (name: string, measure: string) =>
  layer(
    name,
    {
      ...newRotator({ x: 200, y: 150 }, handSize),
      offsetY: -10,
      rotationAngle: 360,
    },
    measure,
    HAND,
  );

const barLayer = (
  name: string,
  measure: string,
  overrides: Partial<ReturnType<typeof newBar>> = {},
) =>
  layer(
    name,
    {
      ...newBar(20, 200),
      w: 300,
      h: 10,
      solidColor: "#333333",
      barColor: "#00ff00",
      barOpacity: 0.5,
      ...overrides,
    },
    measure,
  );

const shapeLayer = (
  name: string,
  shape: ShapeSubType,
  overrides: Partial<ShapeMeter> = {},
) =>
  layer(name, {
    ...newShape(shape, { x: 100, y: 100 }),
    x: 60,
    y: 80,
    w: 80,
    h: 40,
    fillColor: "#0000ff",
    strokeColor: "#000000",
    strokeWidth: 0,
    ...overrides,
  });

describe("buildSkinIni", () => {
  it("exports an empty skin", async () => {
    const { ini, fontsToCopy, imagesToCopy } = buildSkinIni(
      [],
      skin,
      [],
      metadata,
      false,
    );
    expect(fontsToCopy).toEqual([]);
    expect(imagesToCopy).toEqual([]);
    await expect(ini).toMatchFileSnapshot(snap("empty"));
  });

  it("adds mouse-scroll resize actions when enabled", async () => {
    const { ini } = buildSkinIni([], skin, [], metadata, true);
    await expect(ini).toMatchFileSnapshot(snap("scroll-resize"));
  });

  it("exports custom text with local and fallback fonts", async () => {
    const { ini, fontsToCopy } = buildSkinIni(
      [
        textLayer("LocalFont", "custom-text", {
          font: "Nestor Bold",
          text: "Bold local font",
        }),
        textLayer("ItalicFallback", "custom-text", {
          font: "Segoe UI Italic",
          angle: 90,
          color: "#123456",
          opacity: 0.5,
        }),
      ],
      skin,
      fonts,
      metadata,
      false,
    );
    expect(fontsToCopy).toEqual(["NestorTest-Bold.otf"]);
    await expect(ini).toMatchFileSnapshot(snap("text-custom"));
  });

  it("keeps line breaks out of the INI's own lines", () => {
    const text = textLayer("Text1", "custom-text", { text: "one\ntwo" });
    const { ini } = buildSkinIni([text], skin, [], metadata, false);
    expect(ini).toContain("\nText=one#CRLF#two\n");
  });

  it("exports the alignment, except the default", () => {
    const texts = (["left", "center", "right"] as const).map((align) =>
      textLayer(align, "custom-text", { align }),
    );
    const { ini } = buildSkinIni(texts, skin, [], metadata, false);
    expect(ini.match(/StringAlign=\w+/g)).toEqual([
      "StringAlign=Center",
      "StringAlign=Right",
    ]);
  });

  it("exports every text measure", async () => {
    const measures = TEXT_MEASURES.map((m) => m.id);
    const layers = measures.map((m, i) =>
      textLayer(`Text${i}`, m, { y: 10 + i * 5 }),
    );
    const { ini } = buildSkinIni(layers, skin, fonts, metadata, false);
    // Every layer gets a meter section.
    for (let i = 0; i < measures.length; i++) {
      expect(ini).toContain(`[Text${i}]\nMeter=String`);
    }
    await expect(ini).toMatchFileSnapshot(snap("text-measures"));
  });

  it("exports a rotated image and de-duplicates image copies", async () => {
    const image = (name: string, angle: number) =>
      layer(
        name,
        { ...newImage({ x: 200, y: 150 }, { width: 200, height: 100 }), angle },
        "",
        "C:/images/logo.png",
      );
    const { ini, imagesToCopy } = buildSkinIni(
      [image("Logo", 0), image("LogoRotated", 45)],
      skin,
      [],
      metadata,
      false,
    );
    expect(imagesToCopy).toEqual(["C:/images/logo.png"]);
    await expect(ini).toMatchFileSnapshot(snap("image"));
  });

  it("crops, greys and tints images", () => {
    const image = newImage({ x: 200, y: 150 }, { width: 100, height: 50 });
    const options = (values: Partial<typeof image>) =>
      buildSkinIni(
        [layer("Image1", { ...image, ...values }, "", "C:/images/logo.png")],
        skin,
        [],
        metadata,
        false,
      ).ini.match(/^(ImageCrop|Greyscale|ImageTint)=.*/gm);
    expect(options({})).toBeNull();
    expect(options({ opacity: 0.5 })).toEqual(["ImageTint=255,255,255,128"]);
    expect(
      options({
        cropX: 10,
        cropY: 20,
        cropW: 100,
        cropH: 50,
        greyscale: true,
        tintColor: "#ff8000",
      }),
    ).toEqual([
      "ImageCrop=10,20,100,50",
      "Greyscale=1",
      "ImageTint=255,128,0,255",
    ]);
  });

  it("turns images with a matrix, moved by measures", () => {
    const image = layer(
      "Wide",
      {
        ...newImage({ x: 200, y: 150 }, { width: 300, height: 50 }),
        angle: 90,
      },
      "",
      "C:/images/logo.png",
    );
    const { ini } = buildSkinIni([image], skin, [], metadata, false);
    expect(ini).not.toContain("ImageRotate");
    expect(ini).toContain("W=(300 * #Scale#)\nH=(50 * #Scale#)");
    // A quarter turn around (200, 150): (x, y) goes to (350 - y, x - 50).
    expect(ini).toContain("Formula=(350 * #Scale#)");
    expect(ini).toContain("Formula=(-50 * #Scale#)");
    // Rainmeter 4.5.28 ignores calculations inside the matrix itself.
    expect(ini).toContain(
      "TransformationMatrix=0; 1; -1; 0; [MeasureWideMoveX:4]; [MeasureWideMoveY:4]\n",
    );
  });

  it("puts the middle of a rotator on its turning point", () => {
    const { ini } = buildSkinIni(
      [
        layer(
          "Hand",
          {
            ...newRotator({ x: 200, y: 150 }, handSize),
            offsetY: 40,
            startAngle: 180,
          },
          "rotator-time-second",
          HAND,
        ),
      ],
      skin,
      [],
      metadata,
      false,
    );
    // Turning point (200, 190); 90px down in the 20 x 100 picture.
    expect(ini).toContain("W=20\nH=100\nX=190\nY=140\n");
    expect(ini).toContain("OffsetX=10\nOffsetY=90\n");
    expect(ini).toContain(`StartAngle=${Math.PI}\n`);
  });

  it("exports every rotator measure", async () => {
    const measures = ROTATOR_MEASURES.map((m) => m.id);
    const layers = measures.map((m, i) => rotatorLayer(`Rotator${i}`, m));
    const { ini, imagesToCopy } = buildSkinIni(
      layers,
      skin,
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
      BAR_MEASURES.map((m, i) => barLayer(`Bar${i}`, m.id, { maxSpeed: 50 })),
      skin,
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
          x: 20.6,
          w: 10.4,
        }),
      ],
      skin,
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
        shapeLayer("Rect", "rect", { radius: 6 }),
        shapeLayer("RectStroked", "rect", {
          strokeWidth: 2,
          strokeColor: "#ff0000",
          strokeOpacity: 0.5,
          angle: 30,
        }),
        shapeLayer("Circle", "circle", { x: 75, y: 75, w: 50, h: 50 }),
        shapeLayer("Triangle", "triangle", {
          fillColor: "#008000",
          fillOpacity: 0.25,
        }),
        shapeLayer("Line", "line", { y: 100, h: 0, strokeWidth: 3 }),
      ],
      skin,
      [],
      metadata,
      false,
    );
    await expect(ini).toMatchFileSnapshot(snap("shapes"));
  });

  it("writes the network maximum in bits, for meters that need it", () => {
    const { ini } = buildSkinIni(
      [
        barLayer("Bar", "bar-net-download", { maxSpeed: 250 }),
        textLayer("Text", "net-download"),
      ],
      skin,
      [],
      metadata,
      false,
    );
    expect(ini.match(/MaxValue=\d+/g)).toEqual(["MaxValue=250000000"]);
  });

  it("has sample text for every text measure", () => {
    const missing = TEXT_MEASURES.filter((m) => !sampleText(m.id));
    expect(missing).toEqual([]);
  });

  it("leaves out hidden layers, with their fonts and images", () => {
    const hidden = [
      textLayer("Text1", "custom-text", { font: "Nestor Bold" }),
      rotatorLayer("Rotator1", "rotator-time-second"),
    ].map((l) => ({ ...l, visible: false }));
    const { ini, fontsToCopy, imagesToCopy } = buildSkinIni(
      [...hidden, barLayer("Bar1", "bar-cpu")],
      skin,
      fonts,
      metadata,
      false,
    );
    expect(ini.match(/^Meter=.*/gm)).toEqual(["Meter=Bar"]);
    expect([fontsToCopy, imagesToCopy]).toEqual([[], []]);
  });

  it("uses safe, unique section names for renamed layers", () => {
    const { ini } = buildSkinIni(
      [barLayer("CPU load", "bar-cpu"), barLayer("CPU load", "bar-cpu")],
      skin,
      [],
      metadata,
      false,
    );
    expect(ini).toContain("[CPUload]\nMeter=Bar\nMeasureName=MeasureCPUload\n");
    expect(ini).toContain(
      "[CPUload_2]\nMeter=Bar\nMeasureName=MeasureCPUload_2\n",
    );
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
      skin,
      [],
      metadata,
      false,
    );
    expect(ini).not.toContain("[Unknown]");
  });
});

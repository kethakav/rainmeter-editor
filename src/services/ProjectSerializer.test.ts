// Round-trip tests for project save/load.
//
// Like SkinIniBuilder.test.ts, layers are plain stubs instead of Fabric
// objects (Fabric needs a DOM). Each stub's toObject() returns its data the way
// Fabric does (groups list children under `objects`); the test reviver turns
// saved data back into a stub, so serialize -> JSON -> parse -> restore ->
// buildSkinIni must give the same INI as exporting the original layers.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dataUrlToBytes,
  EXTRA_FABRIC_PROPS,
  FabricData,
  parseProject,
  pngToDataUrl,
  ProjectFormatError,
  projectFontFamilies,
  projectImageSources,
  replaceImageSources,
  restoreProject,
  SerializableBackground,
  SerializableLayer,
  SerializableObject,
  serializeProject,
} from "./ProjectSerializer";
import { BarMeter, newBar } from "@/meters/bar";
import { buildSkinIni, ExportLayer } from "./SkinIniBuilder";
import { LayerProperties, LayerType } from "@/types/layers";

const metadata = {
  name: "Round Trip",
  author: "Tester",
  version: "1.0",
  description: "Project round-trip fixture",
};

type Stub = SerializableObject & Record<string, unknown>;

// A Fabric-like object: fields readable directly (as the exporter does) and
// toObject() returning a copy, with group children as `objects`.
function stub(data: FabricData, children?: FabricData[]): Stub {
  const kids = children?.map((c) => stub(c));
  return {
    ...data,
    ...(kids ? { _objects: kids } : {}),
    getCenterPoint: () => ({ x: data.left, y: data.top }),
    toObject(props?: string[]) {
      expect(props).toEqual(EXTRA_FABRIC_PROPS);
      const out: FabricData = { ...data };
      if (kids) out.objects = kids.map((k) => k.toObject(props));
      return out;
    },
  };
}

// Test reviver: saved Fabric data back to a stub, `objects` -> `_objects`.
async function reviveStub(data: FabricData): Promise<Stub> {
  const { objects, ...rest } = data as FabricData & { objects?: FabricData[] };
  return stub(rest, objects);
}

// A layer with our own data; toObject() must not be used for it.
function meterStub(meter: BarMeter): Stub {
  return {
    meter,
    toObject: () => {
      throw new Error("meters are saved as data");
    },
  };
}

const emptyGroup = () => stub({ type: "Group" }, []);

function layer(
  id: string,
  type: LayerType,
  object: Stub,
  extra: Partial<SerializableLayer> = {},
): SerializableLayer {
  return {
    id,
    type,
    name: id,
    visible: true,
    locked: false,
    measure: "",
    fontName: "null",
    imageSrc: "",
    properties: [],
    fabricObject: object,
    UIElements: emptyGroup(),
    ...extra,
  };
}

const background: SerializableBackground = {
  left: 380,
  top: 190,
  width: 451,
  height: 321,
  _objects: [{ width: 450, height: 320, fill: "#202020" }],
};

const rotatorProps: LayerProperties[] = [
  { property: "offsetX", value: "0" },
  { property: "offsetY", value: "-10" },
  { property: "startAngle", value: "0" },
  { property: "rotationAngle", value: "270" },
];

function sampleLayers(): SerializableLayer[] {
  return [
    layer(
      "Image1",
      LayerType.IMAGE,
      stub({
        type: "Image",
        left: 600,
        top: 350,
        width: 100,
        height: 50,
        scaleX: 2,
        scaleY: 2,
        angle: 15,
        src: "http://asset.localhost/C%3A%2Fimages%2Flogo.png",
      }),
      { imageSrc: "C:/images/logo.png" },
    ),
    layer(
      "Text1",
      LayerType.TEXT,
      stub({
        type: "IText",
        left: 450,
        top: 250,
        angle: 0,
        fill: "#ff8000",
        opacity: 0.8,
        fontSize: 24,
        fontFamily: "Nestor Bold",
        text: "Hello",
      }),
      { measure: "custom-text", fontName: "Nestor Bold" },
    ),
    layer(
      "Clock1",
      LayerType.TEXT,
      stub({
        type: "IText",
        left: 460,
        top: 300,
        angle: 90,
        fill: "#123456",
        opacity: 1,
        fontSize: 18,
        fontFamily: "Arial",
        text: "15:15",
      }),
      { measure: "time-hour-minute-24", visible: false },
    ),
    layer(
      "Rotator1",
      LayerType.ROTATOR,
      stub({
        type: "Image",
        left: 600,
        top: 350,
        width: 20,
        height: 100,
        scaleX: 1,
        scaleY: 1,
        angle: 0,
        src: "http://asset.localhost/needle",
      }),
      {
        measure: "rotator-time-second",
        imageSrc: "C:/images/hand.png",
        properties: rotatorProps,
        locked: true,
        UIElements: stub(
          { type: "Group", left: 600, top: 340, visible: true },
          [
            { type: "Circle", radius: 5, fill: "#FF0000" },
            { type: "Circle", radius: 40, angle: -90, endAngle: 270 },
            { type: "Line", x1: 0, y1: 0, x2: 50, y2: 0 },
          ],
        ),
      },
    ),
    layer(
      "Bar1",
      LayerType.BAR,
      meterStub({
        ...newBar(420, 400),
        w: 300,
        h: 10,
        orientation: "vertical",
        flip: true,
        barOpacity: 0.5,
      }),
      { measure: "bar-cpu" },
    ),
    layer(
      "Rectangle1",
      LayerType.SHAPE,
      stub({
        type: "Rect",
        left: 500,
        top: 300,
        width: 80,
        height: 40,
        scaleX: 1,
        scaleY: 1,
        angle: 30,
        fill: "#0000ff",
        stroke: "rgba(255,0,0,0.5)",
        strokeWidth: 2,
        opacity: 1,
        rx: 6,
        ry: 6,
      }),
      { properties: [{ property: "shapeType", value: "rect" }] },
    ),
  ];
}

const fonts = [
  {
    name: "Nestor Bold",
    familyName: "Nestor",
    subfamily: "Bold",
    src: "NestorTest-Bold.otf",
    path: "C:/fonts/NestorTest-Bold.otf",
  },
];

// Serialize, go through the file format as text, and restore with stubs.
async function roundTrip(layers: SerializableLayer[]) {
  const text = JSON.stringify(serializeProject({ layers, background }));
  return restoreProject(parseProject(text), {
    reviveObject: reviveStub,
    createMeter: meterStub,
    toAssetUrl: (p) => `asset://${p}`,
  });
}

const exportIni = (
  layers: ExportLayer[],
  bg: Parameters<typeof buildSkinIni>[1],
) => buildSkinIni(layers, bg, fonts, metadata, true);

describe("ProjectSerializer", () => {
  it("re-exports the same INI after save and load", async () => {
    const original = sampleLayers();
    const restored = await roundTrip(original);

    const before = exportIni(original, background);
    const after = exportIni(restored.layers, restored.background);
    expect(after.ini).toBe(before.ini);
    expect(after.fontsToCopy).toEqual(before.fontsToCopy);
    expect(after.imagesToCopy).toEqual(before.imagesToCopy);
    // Sanity: the fixture really exercises every layer type.
    expect(before.ini).toContain("Meter=Rotator");
    expect(before.ini).toContain("Meter=Bar");
    expect(before.ini).toContain("Meter=Shape");
    expect(before.ini).toContain("Meter=Image");
  });

  it("keeps layer metadata, order and lock/visibility", async () => {
    const original = sampleLayers();
    const restored = await roundTrip(original);
    const pick = (l: SerializableLayer | (typeof restored.layers)[number]) => ({
      id: l.id,
      type: l.type,
      name: l.name,
      visible: l.visible,
      locked: l.locked,
      measure: l.measure,
      fontName: l.fontName,
      imageSrc: l.imageSrc,
      properties: l.properties,
    });
    expect(restored.layers.map(pick)).toEqual(original.map(pick));
  });

  it("restores the skin background", async () => {
    const { background: bg } = await roundTrip([]);
    expect(bg).toEqual({
      left: 380,
      top: 190,
      width: 451,
      height: 321,
      rectWidth: 450,
      rectHeight: 320,
      fill: "#202020",
    });
  });

  it("stores image paths, not asset URLs", async () => {
    const project = serializeProject({ layers: sampleLayers(), background });
    for (const l of project.layers.filter((l) => l.imageSrc)) {
      expect(l.object).not.toHaveProperty("src");
    }
    const restored = await roundTrip(sampleLayers());
    const image = restored.layers.find((l) => l.id === "Image1")!;
    expect(image.fabricObject.src).toBe("asset://C:/images/logo.png");
  });

  it("saves rotator UI elements only for layers that have them", async () => {
    const project = serializeProject({ layers: sampleLayers(), background });
    const rotator = project.layers.find((l) => l.type === LayerType.ROTATOR)!;
    expect(rotator.uiElements?.objects).toHaveLength(3);
    // Visibility follows selection, so it is not saved, and restores hidden.
    expect(rotator.uiElements).not.toHaveProperty("visible");
    for (const l of project.layers.filter((l) => l !== rotator)) {
      expect(l.uiElements).toBeNull();
    }

    const restored = await roundTrip(sampleLayers());
    const ui = restored.layers.find((l) => l.id === "Rotator1")!.UIElements!;
    expect(ui.visible).toBe(false);
    expect(ui._objects).toHaveLength(3);
  });

  it("snapshots are detached from live layers", () => {
    const layers = sampleLayers();
    const project = serializeProject({ layers, background });
    const copy = JSON.parse(JSON.stringify(project));
    layers[3].properties[0].value = "99";
    layers[3].name = "Renamed";
    expect(project).toEqual(copy);
  });

  it("serializes identically twice (stable for change detection)", () => {
    const a = serializeProject({ layers: sampleLayers(), background });
    const b = serializeProject({ layers: sampleLayers(), background });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("lists font families of text layers", () => {
    const project = serializeProject({ layers: sampleLayers(), background });
    expect(projectFontFamilies(project)).toEqual(["Nestor Bold", "Arial"]);
  });

  it("handles a project without background", async () => {
    const project = serializeProject({ layers: [], background: null });
    expect(project).toEqual({
      version: 2,
      app: "rainmeter-editor",
      background: null,
      layers: [],
    });
    expect(parseProject(JSON.stringify(project))).toEqual(project);
  });

  // A v1 file as written by serializeProject, kept as-is. If this fails, files
  // saved by released versions would no longer open: see docs/project-format.md.
  it("opens the saved v1 example file", async () => {
    const text = readFileSync(
      new URL("./__fixtures__/project-v1.rmproj", import.meta.url),
      "utf-8",
    );
    const project = parseProject(text);
    expect(project.version).toBe(2); // Upgraded while parsing.
    const restored = await restoreProject(project, {
      reviveObject: reviveStub,
      createMeter: meterStub,
      toAssetUrl: (p) => `asset://${p}`,
    });
    expect(restored.layers.map((l) => [l.name, l.type, l.measure])).toEqual([
      ["Image1", "image", ""],
      ["Text1", "text", "custom-text"],
      ["Clock1", "text", "time-hour-minute-24"],
      ["Rotator1", "rotator", "rotator-time-second"],
      ["Bar1", "bar", "bar-cpu"],
      ["Rectangle1", "shape", ""],
    ]);
    const { ini } = exportIni(restored.layers, restored.background);
    await expect(ini).toMatchFileSnapshot("./__snapshots__/project-v1.ini");
  });

  it("opens the saved v2 example file", async () => {
    const text = readFileSync(
      new URL("./__fixtures__/project-v2.rmproj", import.meta.url),
      "utf-8",
    );
    const restored = await restoreProject(parseProject(text), {
      reviveObject: reviveStub,
      createMeter: meterStub,
      toAssetUrl: (p) => `asset://${p}`,
    });
    const { ini } = exportIni(restored.layers, restored.background);
    await expect(ini).toMatchFileSnapshot("./__snapshots__/project-v2.ini");
  });

  it("rejects a bar without valid data", () => {
    const [bar] = serializeProject({
      layers: sampleLayers().filter((l) => l.type === LayerType.BAR),
      background,
    }).layers;
    for (const meter of [undefined, { ...bar.meter, w: "wide" }]) {
      const layers = [{ ...bar, meter }];
      expect(() =>
        parseProject({ version: 2, background: null, layers }),
      ).toThrow(/Layer 1/);
    }
  });

  describe("images stored in the file", () => {
    const project = serializeProject({ layers: sampleLayers(), background });

    it("snapshots never contain image data", () => {
      expect(project).not.toHaveProperty("images");
    });

    it("survive a round trip byte for byte", () => {
      // Longer than one chunk of pngToDataUrl, with every byte value.
      const bytes = Uint8Array.from({ length: 70_000 }, (_, i) => i % 256);
      const images = { "image:a": pngToDataUrl(bytes) };
      const parsed = parseProject(JSON.stringify({ ...project, images }));
      expect(dataUrlToBytes(parsed.images!["image:a"])).toEqual(bytes);
    });

    it("rejects anything but PNG data", () => {
      for (const images of [
        { a: "https://example.com/a.png" },
        { a: 5 },
        ["x"],
      ]) {
        expect(() => parseProject({ ...project, images })).toThrow(/images/);
      }
    });

    it("lists and replaces image sources without changing the original", () => {
      expect(projectImageSources(project)).toEqual([
        "C:/images/logo.png",
        "C:/images/hand.png",
      ]);
      const replaced = replaceImageSources(
        project,
        new Map([["C:/images/logo.png", "image:a"]]),
      );
      expect(projectImageSources(replaced)).toEqual([
        "image:a",
        "C:/images/hand.png",
      ]);
      expect(projectImageSources(project)[0]).toBe("C:/images/logo.png");
    });
  });

  describe("parseProject", () => {
    it("rejects invalid JSON", () => {
      expect(() => parseProject("{nope")).toThrow(ProjectFormatError);
    });

    it("rejects other JSON files", () => {
      expect(() => parseProject("[]")).toThrow(/not a Rainmeter Editor/);
      expect(() => parseProject('{"layers": []}')).toThrow(
        /not a Rainmeter Editor/,
      );
    });

    it("rejects projects from a newer format version", () => {
      expect(() =>
        parseProject({ version: 3, background: null, layers: [] }),
      ).toThrow(/newer version/);
    });

    it("rejects unknown layer types and missing objects", () => {
      const base = { version: 2, background: null };
      const good = serializeProject({ layers: sampleLayers(), background })
        .layers[0];
      expect(() =>
        parseProject({ ...base, layers: [{ ...good, type: "video" }] }),
      ).toThrow(/Layer 1/);
      expect(() =>
        parseProject({ ...base, layers: [good, { ...good, object: null }] }),
      ).toThrow(/Layer 2/);
    });

    it("rejects a malformed background", () => {
      expect(() =>
        parseProject({ version: 1, background: { left: "x" }, layers: [] }),
      ).toThrow(/background/);
    });
  });
});

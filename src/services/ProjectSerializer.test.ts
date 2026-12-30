// Tests for the project file format: round trips, checks, and files saved by
// every format version.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newBar } from "@/meters/bar";
import { newImage } from "@/meters/image";
import { newRotator } from "@/meters/rotator";
import { newShape } from "@/meters/shape";
import { newText } from "@/meters/text";
import type { Meter } from "@/meters";
import { LayerConfig, LayerType } from "@/types/layers";
import {
  dataUrlToBytes,
  parseProject,
  pngToDataUrl,
  ProjectFormatError,
  projectFontFamilies,
  projectImageSources,
  replaceImageSources,
  serializeProject,
} from "./ProjectSerializer";
import { buildSkinIni } from "./SkinIniBuilder";

const skin = { width: 450, height: 320, fill: "#202020" };

const layer = (
  name: string,
  meter: Meter,
  extra: Partial<LayerConfig> = {},
): LayerConfig => ({
  id: name,
  type: meter.type as LayerType,
  name,
  visible: true,
  locked: false,
  measure: "",
  imageSrc: "",
  meter,
  ...extra,
});

const at = { x: 200, y: 150 };

const sampleLayers = (): LayerConfig[] => [
  layer("Image1", newImage(at, { width: 200, height: 100 }), {
    imageSrc: "C:/images/logo.png",
  }),
  layer("Text1", newText(70, 60, "Hello", "Nestor Bold"), {
    measure: "custom-text",
  }),
  layer("Clock1", newText(70, 90, "15:15", "Arial"), {
    measure: "time-hour-minute-24",
    visible: false,
  }),
  layer("Rotator1", newRotator(at, { width: 20, height: 100 }), {
    measure: "rotator-time-second",
    imageSrc: "C:/images/hand.png",
    locked: true,
  }),
  layer("Bar1", newBar(40, 210), { measure: "bar-cpu" }),
  layer("Rectangle1", newShape("rect", at)),
];

const fixture = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf-8");

const fonts = [
  {
    name: "Nestor Bold",
    familyName: "Nestor",
    subfamily: "Bold",
    src: "NestorTest-Bold.otf",
    path: "C:/fonts/NestorTest-Bold.otf",
  },
];

const metadata = {
  name: "Round Trip",
  author: "Tester",
  version: "1.0",
  description: "Project round-trip fixture",
};

const exportIni = (text: string) => {
  const project = parseProject(text);
  return buildSkinIni(project.layers, project.skin, fonts, metadata, true).ini;
};

describe("ProjectSerializer", () => {
  it("keeps everything through save and load", () => {
    const project = serializeProject({ layers: sampleLayers(), skin });
    expect(project.layers).toEqual(sampleLayers());
    expect(parseProject(JSON.stringify(project))).toEqual(project);
  });

  it("snapshots are detached from live layers", () => {
    const layers = sampleLayers();
    const project = serializeProject({ layers, skin });
    const copy = JSON.parse(JSON.stringify(project));
    layers[3].meter.x = 99;
    layers[3].name = "Renamed";
    expect(project).toEqual(copy);
  });

  it("lists font families of text layers", () => {
    const project = serializeProject({ layers: sampleLayers(), skin });
    expect(projectFontFamilies(project)).toEqual(["Nestor Bold", "Arial"]);
  });

  // Files as written by each version, kept as they are. If one fails, projects
  // saved by that version no longer open: see docs/project-format.md.
  it.each(["project-v1", "project-v2", "project-v3"])(
    "opens the saved example file %s",
    async (name) => {
      const project = parseProject(fixture(`${name}.rmproj`));
      expect(project.version).toBe(3);
      expect(project.layers.map((l) => [l.name, l.type, l.measure])).toEqual([
        ["Image1", "image", ""],
        ["Text1", "text", "custom-text"],
        ["Clock1", "text", "time-hour-minute-24"],
        ["Rotator1", "rotator", "rotator-time-second"],
        ["Bar1", "bar", "bar-cpu"],
        ["Rectangle1", "shape", ""],
      ]);
      await expect(exportIni(fixture(`${name}.rmproj`))).toMatchFileSnapshot(
        `./__snapshots__/${name}.ini`,
      );
    },
  );

  describe("images stored in the file", () => {
    const project = serializeProject({ layers: sampleLayers(), skin });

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
    const base = { version: 3, skin };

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
      expect(() => parseProject({ version: 4, skin, layers: [] })).toThrow(
        /newer version/,
      );
    });

    it("rejects a broken skin", () => {
      expect(() =>
        parseProject({ ...base, skin: { width: "x" }, layers: [] }),
      ).toThrow(/background/);
      expect(() =>
        parseProject({ version: 1, background: { left: "x" }, layers: [] }),
      ).not.toThrow(); // Positions are only needed by layers.
    });

    it("rejects unknown layer types and broken data", () => {
      const [good] = sampleLayers();
      for (const bad of [
        null,
        { ...good, type: "hologram" },
        { ...good, type: "bar" },
        { ...good, meter: undefined },
        { ...good, meter: { ...good.meter, w: "wide" } },
        { ...good, meter: { ...good.meter, x: null } },
        layer("S", { ...newShape("rect", at), shape: "star" as "rect" }),
      ]) {
        expect(() => parseProject({ ...base, layers: [good, bad] })).toThrow(
          /Layer 2/,
        );
      }
    });

    it("fills in fields that an older file doesn't have", () => {
      const { flip: _, ...meter } = newBar(1, 2);
      const bar = { ...layer("Bar1", newBar(1, 2)), meter };
      const [read] = parseProject({ ...base, layers: [bar] }).layers;
      expect(read.meter).toEqual(newBar(1, 2));
    });
  });
});

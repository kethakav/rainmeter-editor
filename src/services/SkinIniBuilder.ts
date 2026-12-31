// SkinIniBuilder.ts
// Pure Rainmeter INI generation: no Tauri or filesystem access, so it can be unit-tested.
import type { Meter } from "@/meters";
import type { BarMeter } from "@/meters/bar";
import { rainmeterColor } from "@/meters/color";
import { boxCenter } from "@/meters/frame";
import { ImageMeter, isCropped } from "@/meters/image";
import { pivot, RotatorMeter } from "@/meters/rotator";
import type { ShapeMeter } from "@/meters/shape";
import type { TextMeter } from "@/meters/text";
import {
  findBarMeasure,
  findRotatorMeasure,
  findTextMeasure,
  MeasureSection,
} from "./measures";
import { createSectionNamer } from "./layerNames";

// Types for Rainmeter Skin Components
interface RainmeterMetadata {
  name: string;
  author: string;
  version: string;
  description: string;
}

interface RainmeterSkinProperties {
  allowScrollResize: boolean;
}

interface RainmeterVariable {
  key: string;
  value: string;
}

type RainmeterMeasure = MeasureSection;

interface RainmeterMeter {
  type:
    | "String"
    | "Image"
    | "Shape"
    | "Rotator"
    | "Bar"
    | "Button"
    | "Audio"
    | "WebParser"
    | "Measure"
    | "Meter";
  name: string;
  measureName?: string;
  measureName2?: string;
  measureName3?: string;
  measureName4?: string;
  measureName5?: string;
  measureName6?: string;
  measureName7?: string;
  measureName8?: string;
  options: Record<string, string>;
}

interface RainmeterSkinLayer {
  measure?: RainmeterMeasure;
  meter?: RainmeterMeter;
}

class RainmeterSkinExporter {
  private baseTemplate: string;
  private layers: RainmeterSkinLayer[] = [];
  private metadata: RainmeterMetadata;
  private skinWidth: number = 0;
  private skinHeight: number = 0;
  public properties: RainmeterSkinProperties = { allowScrollResize: false };
  private variables: RainmeterVariable[] = [];

  constructor(
    metadata: RainmeterMetadata,
    skinWidth: number,
    skinHeight: number,
  ) {
    this.metadata = metadata;
    this.skinWidth = skinWidth;
    this.skinHeight = skinHeight;
    this.baseTemplate = this.createBaseTemplate();
  }

  private createBaseTemplate(): string {
    return `[Metadata]
Name=${this.metadata.name}
Author=${this.metadata.author}
Version=${this.metadata.version}
Description=${this.metadata.description}

[Rainmeter]
Update=1000
BackgroundMode=2
SolidColor=0,0,0,1
SkinWidth=(${this.skinWidth.toString()} * #Scale#)
SkinHeight=(${this.skinHeight.toString()} * #Scale#)
AccurateText=1
`;
  }

  addVariable(key: string, value: string): this {
    this.variables.push({ key, value });
    return this;
  }

  addLayer(layer: RainmeterSkinLayer): this {
    this.layers.push(layer);
    return this;
  }

  export(): string {
    let exportContent = this.baseTemplate;

    // Add scoll resizing here ==================================================================

    if (this.properties.allowScrollResize) {
      exportContent +=
        'MouseScrollUpAction=[!SetVariable Scale "(#Scale#+#ScrollMouseIncrement#)"][!WriteKeyValue Variables Scale "(#Scale#+#ScrollMouseIncrement#)"][!Refresh] \n';
      exportContent +=
        'MouseScrollDownAction=[!SetVariable Scale "(#Scale#-#ScrollMouseIncrement# < 0.2 ? 0.2 : #Scale#-#ScrollMouseIncrement#)"][!WriteKeyValue Variables Scale "(#Scale#-#ScrollMouseIncrement# < 0.2 ? 0.2 : #Scale#-#ScrollMouseIncrement#)"][!Refresh]\n';
      exportContent += "\n";
    } else {
      exportContent += "\n";
    }
    // Add Variables section
    if (this.variables.length > 0) {
      exportContent += "[Variables]\n";
      this.variables.forEach((variable) => {
        exportContent += `${variable.key}=${variable.value}\n`;
      });
      exportContent += "\n";
    }

    // Add Measures
    this.layers
      .filter((layer) => layer.measure)
      .forEach((layer) => {
        const measure = layer.measure!;
        exportContent += `[${measure.name}]\n`;
        exportContent += `Measure=${measure.type}\n`;

        Object.entries(measure.options).forEach(([key, value]) => {
          exportContent += `${key}=${value}\n`;
        });

        exportContent += "\n";
      });

    // Add Meters
    this.layers
      .filter((layer) => layer.meter)
      .forEach((layer) => {
        const meter = layer.meter!;
        exportContent += `[${meter.name}]\n`;
        exportContent += `Meter=${meter.type}\n`;

        if (meter.measureName) {
          exportContent += `MeasureName=${meter.measureName}\n`;
        }
        if (meter.measureName2) {
          exportContent += `MeasureName2=${meter.measureName2}\n`;
        }
        if (meter.measureName3) {
          exportContent += `MeasureName3=${meter.measureName3}\n`;
        }
        if (meter.measureName4) {
          exportContent += `MeasureName4=${meter.measureName4}\n`;
        }
        if (meter.measureName5) {
          exportContent += `MeasureName5=${meter.measureName5}\n`;
        }
        if (meter.measureName6) {
          exportContent += `MeasureName6=${meter.measureName6}\n`;
        }
        if (meter.measureName7) {
          exportContent += `MeasureName7=${meter.measureName7}\n`;
        }
        if (meter.measureName8) {
          exportContent += `MeasureName8=${meter.measureName8}\n`;
        }

        Object.entries(meter.options).forEach(([key, value]) => {
          exportContent += `${key}=${value}\n`;
        });

        exportContent += "\n";
      });

    return exportContent;
  }
}

export interface SkinMetadata {
  name: string;
  author: string;
  version: string;
  description: string;
}

/** Font entry as cached by LocalFontManager. */
export interface ExportFont {
  name: string;
  familyName: string;
  subfamily: string;
  src: string;
  path: string;
}

/** The part of a layer that the exporter reads. */
export interface ExportLayer {
  name: string;
  measure: string;
  imageSrc: string;
  meter: Meter;
  /** Hidden layers aren't exported. Default true. */
  visible?: boolean;
}

export interface SkinIniResult {
  ini: string;
  /** Font file names (LocalFontManager `src`) used by text layers. */
  fontsToCopy: string[];
  /** Image source paths; index i is exported as @Resources/Images/i.png. */
  imagesToCopy: string[];
}

// Lengths are written so that they grow with the skin's Scale variable.
const scaled = (value: number) => `(${tidy(value)} * #Scale#)`;

/** Rainmeter cuts fractions off meter positions and sizes: round them. */
const scaledInt = (value: number) => scaled(Math.round(value));

/** At most 4 decimals, and no "-0". */
const tidy = (value: number) => Math.round(value * 1e4) / 1e4 + 0;

const radians = (degrees: number) => String((degrees * Math.PI) / 180);

/** FontFace and StringStyle of a full font name like "Nestor Bold Italic". */
function fontOptions(name: string, font: ExportFont | undefined) {
  if (font) {
    const subfamily = font.subfamily.toLowerCase();
    const style =
      (subfamily.includes("bold") ? "bold" : "") +
      (subfamily.includes("italic") ? "italic" : "");
    return {
      FontFace: font.familyName || name,
      StringStyle: style || "normal",
    };
  }
  // Not one of our fonts: a Windows font, whose name may end in its style.
  const words: string[] = name.match(/ (Bold|Italic|Regular)\b/g) ?? [];
  const style = ["Bold", "Italic"].filter((w) => words.includes(` ${w}`));
  return {
    FontFace: words.reduce((face, word) => face.replace(word, ""), name),
    StringStyle: style.join("").toLowerCase() || "normal",
  };
}

const STRING_ALIGN = { left: "Left", center: "Center", right: "Right" };

const textOptions = (m: TextMeter, font: ExportFont | undefined) => {
  const { FontFace, StringStyle } = fontOptions(m.font, font);
  return {
    FontFace,
    FontSize: scaled(m.fontSize * 0.75), // px to pt
    FontColor: rainmeterColor(m.color, m.opacity),
    StringStyle,
    X: scaledInt(m.x),
    Y: scaledInt(m.y),
    ...(m.align === "left" ? {} : { StringAlign: STRING_ALIGN[m.align] }),
    Angle: radians(m.angle),
    AntiAlias: "1",
  };
};

/**
 * Turned images use TransformationMatrix, which turns around the skin's corner
 * and then moves the picture back. ImageRotate would turn the picture before
 * fitting it into whole-pixel W and H, which distorts it.
 */
function imageOptions(
  m: ImageMeter,
  base: string,
): { options: Record<string, string>; measures?: MeasureSection[] } {
  const options = {
    X: scaledInt(m.x),
    Y: scaledInt(m.y),
    W: scaledInt(m.w),
    H: scaledInt(m.h),
    AntiAlias: "1",
  };
  if (m.angle % 360 === 0) return { options };
  // The middle as exported: X, Y, W and H are rounded.
  const c = boxCenter({
    x: Math.round(m.x),
    y: Math.round(m.y),
    w: Math.round(m.w),
    h: Math.round(m.h),
  });
  const angle = (m.angle * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const turn = [cos, sin, -sin, cos].map((v) => Math.round(v * 1e6) / 1e6 + 0);
  // Rainmeter doesn't calculate inside a matrix, so measures do it. They and
  // the image only need to be read once: changing Scale refreshes the skin.
  const move = (axis: string, distance: number): MeasureSection => ({
    type: "Calc",
    name: `${base}Move${axis}`,
    options: { Formula: scaled(distance), UpdateDivider: "-1" },
  });
  const measures = [
    move("X", c.x - cos * c.x + sin * c.y),
    move("Y", c.y - sin * c.x - cos * c.y),
  ];
  const moves = measures.map(({ name }) => `[${name}:4]`);
  return {
    options: {
      ...options,
      TransformationMatrix: [...turn, ...moves].join("; "),
      DynamicVariables: "1",
      UpdateDivider: "-1",
    },
    measures,
  };
}

/** What Rainmeter does to the picture before it turns and resizes it. */
function pictureOptions(m: ImageMeter): Record<string, string> {
  const crop = [m.cropX, m.cropY, m.cropW, m.cropH];
  const tint = rainmeterColor(m.tintColor, m.opacity);
  return {
    ...(isCropped(m) ? { ImageCrop: crop.join(",") } : {}),
    ...(m.greyscale ? { Greyscale: "1" } : {}),
    // The last number is the opacity.
    ...(tint === "255,255,255,255" ? {} : { ImageTint: tint }),
  };
}

function rotatorOptions(m: RotatorMeter): Record<string, string> {
  // Rainmeter turns the picture around the middle of the meter, so the meter is
  // centered on the turning point. It never resizes a Rotator's picture:
  // #Scale# has to scale the meter as a whole.
  const p = pivot(m);
  return {
    W: String(m.w),
    H: String(m.h),
    X: String(Math.round(p.x - m.w / 2)),
    Y: String(Math.round(p.y - m.h / 2)),
    StartAngle: radians(m.startAngle),
    RotationAngle: radians(m.rotationAngle),
    OffsetX: String(tidy(m.w / 2 + m.offsetX)),
    OffsetY: String(tidy(m.h / 2 + m.offsetY)),
    AntiAlias: "1",
    TransformationMatrix: "#Scale#; 0; 0; #Scale#; 0; 0",
  };
}

const barOptions = (m: BarMeter): Record<string, string> => ({
  X: scaledInt(m.x),
  Y: scaledInt(m.y),
  W: scaledInt(m.w),
  H: scaledInt(m.h),
  BarOrientation: m.orientation === "vertical" ? "Vertical" : "Horizontal",
  ...(m.flip ? { Flip: "1" } : {}),
  // BarColor is the filled part, SolidColor the background behind it.
  BarColor: rainmeterColor(m.barColor, m.barOpacity),
  SolidColor: rainmeterColor(m.solidColor, m.solidOpacity),
});

function shapeOptions(m: ShapeMeter, name: string): Record<string, string> {
  const extra: Record<string, string> = {};
  let shape: string;
  if (m.shape === "rect") {
    shape = `Rectangle 0,0,${scaled(m.w)},${scaled(m.h)},${scaled(m.radius)},${scaled(m.radius)}`;
  } else if (m.shape === "circle") {
    const [rx, ry] = [scaled(m.w / 2), scaled(m.h / 2)];
    shape = `Ellipse ${rx},${ry},${rx},${ry}`;
  } else if (m.shape === "triangle") {
    // Rainmeter wants a path's points in an option of their own.
    const path = name + "Path";
    shape = `Path1 ${path}`;
    extra[path] =
      `${scaled(m.w / 2)},0 | LineTo ${scaled(m.w)},${scaled(m.h)} | LineTo 0,${scaled(m.h)} | ClosePath 1`;
  } else {
    shape = `Line 0,0,${scaled(m.w)},0`;
  }
  if (m.shape !== "line") {
    shape += ` | Fill Color ${rainmeterColor(m.fillColor, m.fillOpacity)}`;
  }
  // Without a stroke setting, Rainmeter draws a black 1px one.
  shape +=
    m.strokeWidth > 0
      ? ` | StrokeWidth ${scaled(m.strokeWidth)} | Stroke Color ${rainmeterColor(m.strokeColor, m.strokeOpacity)}`
      : " | StrokeWidth 0 | Stroke Color 0,0,0,0";
  // Rotate turns around the shape's middle, like the editor.
  if (m.angle !== 0) shape += ` | Rotate ${tidy(m.angle)}`;
  return { X: scaledInt(m.x), Y: scaledInt(m.y), Shape: shape, ...extra };
}

export function buildSkinIni(
  layers: ExportLayer[],
  skin: { width: number; height: number },
  systemFonts: ExportFont[],
  metadata: SkinMetadata,
  allowScrollResize: boolean,
): SkinIniResult {
  const exporter = new RainmeterSkinExporter(metadata, skin.width, skin.height);
  exporter.properties.allowScrollResize = allowScrollResize;
  exporter.addVariable("Scale", "1.0");
  exporter.addVariable("ScrollMouseIncrement", "0.05");

  const fontsToCopy = new Set<string>();
  const imagesToCopy: string[] = [];
  const exportedImage = (source: string) => {
    if (!imagesToCopy.includes(source)) imagesToCopy.push(source);
    return `#@#Images/${imagesToCopy.indexOf(source)}.png`;
  };

  const addMeter = (
    layer: ExportLayer,
    type: RainmeterMeter["type"],
    options: Record<string, string>,
    measures?: MeasureSection[],
  ) => {
    measures?.forEach((measure) => exporter.addLayer({ measure }));
    const measureName = measures && "Measure" + layer.name;
    exporter.addLayer({
      meter: { type, name: layer.name, measureName, options },
    });
  };

  const sectionName = createSectionNamer();
  for (const original of layers) {
    // What is hidden in the editor isn't part of the skin.
    if (original.visible === false) continue;
    const { meter } = original;
    const name = sectionName(original.name, meter);
    const layer = { ...original, name };
    const base = "Measure" + name;
    if (meter.type === "text") {
      const font = systemFonts.find((f) => f.name === meter.font);
      const def = findTextMeasure(layer.measure);
      if (!def && layer.measure !== "custom-text") continue;
      const text = def?.text ?? meter.text.replace(/\r?\n/g, "#CRLF#");
      const options = {
        ...textOptions(meter, font),
        ...def?.format,
        Text: text,
      };
      addMeter(layer, "String", options, def?.sections(base));
      if (font) fontsToCopy.add(font.src);
    } else if (meter.type === "image") {
      const ImageName = exportedImage(layer.imageSrc);
      const { options, measures } = imageOptions(meter, base);
      measures?.forEach((measure) => exporter.addLayer({ measure }));
      addMeter(layer, "Image", {
        ImageName,
        ...pictureOptions(meter),
        ...options,
      });
    } else if (meter.type === "rotator") {
      const ImageName = exportedImage(layer.imageSrc);
      const def = findRotatorMeasure(layer.measure);
      if (!def) continue;
      const options: Record<string, string> = {
        ImageName,
        ...rotatorOptions(meter),
      };
      if (def.valueRemainder !== undefined) {
        options.ValueRemainder = String(def.valueRemainder);
      }
      addMeter(layer, "Rotator", options, def.sections(base, meter));
    } else if (meter.type === "bar") {
      const def = findBarMeasure(layer.measure);
      if (def)
        addMeter(layer, "Bar", barOptions(meter), def.sections(base, meter));
    } else {
      addMeter(layer, "Shape", shapeOptions(meter, name));
    }
  }

  return {
    ini: exporter.export(),
    fontsToCopy: [...fontsToCopy],
    imagesToCopy,
  };
}

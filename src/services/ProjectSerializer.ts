// ProjectSerializer.ts
// Pure project (.rmproj) format: no Tauri, filesystem or canvas access, so it
// can be unit-tested and reused for editor state snapshots (undo/redo,
// autosave). File I/O lives in ProjectIO.ts, showing a project in LayerManager.
import { Meter, readMeter } from "@/meters";
import { meterFromFabric } from "@/meters/fromFabric";
import { LayerConfig, LayerProperties, LayerType, Skin } from "@/types/layers";

export const PROJECT_VERSION = 3;
export const PROJECT_EXTENSION = "rmproj";

export interface ProjectFile {
  version: typeof PROJECT_VERSION;
  app: "rainmeter-editor";
  skin: Skin;
  /**
   * Bottom to top, the same order as LayerManager.layers. `imageSrc` is an
   * absolute path or a key of `images`.
   */
  layers: LayerConfig[];
  /**
   * Images stored in the file itself, as PNG data URLs by `imageSrc`. Written
   * by the browser version, which has no image paths; only in saved files,
   * never in the snapshots used for undo.
   */
  images?: Record<string, string>;
}

export class ProjectFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProjectFormatError";
  }
}

const LAYER_TYPES = new Set<string>(Object.values(LayerType));

/** Snapshot the editor state as a versioned project, detached from it. */
export function serializeProject(state: {
  layers: LayerConfig[];
  skin: Skin;
}): ProjectFile {
  const { width, height, fill } = state.skin;
  return {
    version: PROJECT_VERSION,
    app: "rainmeter-editor",
    skin: { width, height, fill },
    layers: state.layers.map((l) => ({
      id: l.id,
      type: l.type,
      name: l.name,
      visible: l.visible,
      locked: l.locked,
      measure: l.measure,
      imageSrc: l.imageSrc,
      meter: { ...l.meter },
    })),
  };
}

const PNG_DATA_URL_PREFIX = "data:image/png;base64,";

export function pngToDataUrl(bytes: Uint8Array): string {
  let binary = "";
  // In chunks: spreading a whole image overflows the argument limit.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return PNG_DATA_URL_PREFIX + btoa(binary);
}

export function dataUrlToBytes(dataUrl: string): Uint8Array<ArrayBuffer> {
  let binary: string;
  try {
    binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  } catch {
    throw new ProjectFormatError("The project's images are invalid.");
  }
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/** Image sources used by the project's layers, without duplicates. */
export function projectImageSources(project: ProjectFile): string[] {
  const sources = project.layers.map((l) => l.imageSrc).filter(Boolean);
  return [...new Set(sources)];
}

/** Copy of the project with layers pointed at other image sources. */
export function replaceImageSources(
  project: ProjectFile,
  replacements: Map<string, string>,
): ProjectFile {
  return {
    ...project,
    layers: project.layers.map((layer) => ({
      ...layer,
      imageSrc: replacements.get(layer.imageSrc) ?? layer.imageSrc,
    })),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const DEFAULT_SKIN: Skin = { width: 400, height: 300, fill: "#ffffff" };

/** Skin and layers of any format version, not checked yet. */
function readState(data: Record<string, unknown>): {
  skin: unknown;
  layers: unknown[];
} {
  const layers = data.layers as unknown[];
  if (data.version === PROJECT_VERSION) return { skin: data.skin, layers };

  // Formats 1 and 2 stored Fabric objects (2: except bars), all in canvas
  // coordinates with the skin somewhere on the canvas.
  const bg = data.background ?? {};
  const old = isRecord(bg) ? bg : {};
  const number = (value: unknown, fallback: number) =>
    value === undefined ? fallback : value;
  const left = Number(number(old.left, 0));
  const top = Number(number(old.top, 0));
  return {
    skin: {
      width: number(old.rectWidth, DEFAULT_SKIN.width),
      height: number(old.rectHeight, DEFAULT_SKIN.height),
      fill: old.fill ?? DEFAULT_SKIN.fill,
    },
    layers: layers.map((layer) => {
      if (!isRecord(layer)) return layer;
      const properties = Array.isArray(layer.properties)
        ? (layer.properties as LayerProperties[])
        : [];
      const meter = isRecord(layer.meter)
        ? (layer.meter as unknown as Meter)
        : isRecord(layer.object)
          ? meterFromFabric(String(layer.type), layer.object, properties)
          : null;
      if (!meter) return { ...layer, meter: null };
      return {
        ...layer,
        meter: { ...meter, x: meter.x - left, y: meter.y - top },
      };
    }),
  };
}

function readSkin(skin: unknown): Skin {
  if (
    !isRecord(skin) ||
    !Number.isFinite(skin.width) ||
    !Number.isFinite(skin.height) ||
    typeof skin.fill !== "string"
  ) {
    throw new ProjectFormatError("The project's skin background is invalid.");
  }
  const { width, height, fill } = skin as unknown as Skin;
  return { width, height, fill };
}

function readLayer(layer: unknown, index: number): LayerConfig {
  const meter = isRecord(layer) ? readMeter(layer.meter) : null;
  if (
    !isRecord(layer) ||
    typeof layer.type !== "string" ||
    !LAYER_TYPES.has(layer.type) ||
    meter?.type !== layer.type
  ) {
    throw new ProjectFormatError(
      `Layer ${index + 1} in the project is invalid.`,
    );
  }
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    id: text(layer.id) || `layer_${index + 1}`,
    type: layer.type as LayerType,
    name: text(layer.name) || `Layer${index + 1}`,
    visible: layer.visible !== false,
    locked: layer.locked === true,
    measure: text(layer.measure),
    imageSrc: text(layer.imageSrc),
    meter,
  };
}

/**
 * Parse and check project file text (or already-parsed JSON) of any format
 * version. The result is always in the current format.
 */
export function parseProject(input: string | unknown): ProjectFile {
  let data: unknown = input;
  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch {
      throw new ProjectFormatError(
        "The file is not a valid project (bad JSON).",
      );
    }
  }
  if (!isRecord(data) || typeof data.version !== "number") {
    throw new ProjectFormatError("The file is not a Rainmeter Editor project.");
  }
  if (data.version > PROJECT_VERSION) {
    throw new ProjectFormatError(
      `This project was saved by a newer version of Rainmeter Editor (format ${data.version}). Update the app to open it.`,
    );
  }
  if (data.version < 1 || !Array.isArray(data.layers)) {
    throw new ProjectFormatError("The file is not a Rainmeter Editor project.");
  }

  const { skin, layers } = readState(data);

  const images = data.images;
  if (
    images !== undefined &&
    (!isRecord(images) ||
      Object.values(images).some(
        (v) => typeof v !== "string" || !v.startsWith(PNG_DATA_URL_PREFIX),
      ))
  ) {
    throw new ProjectFormatError("The project's images are invalid.");
  }

  return {
    version: PROJECT_VERSION,
    app: "rainmeter-editor",
    skin: readSkin(skin),
    layers: layers.map(readLayer),
    ...(images ? { images: images as Record<string, string> } : {}),
  };
}

/** Fonts used by text layers, to load before showing them. */
export function projectFontFamilies(project: ProjectFile): string[] {
  const fonts = project.layers.flatMap(({ meter }) =>
    meter.type === "text" && meter.font ? [meter.font] : [],
  );
  return [...new Set(fonts)];
}

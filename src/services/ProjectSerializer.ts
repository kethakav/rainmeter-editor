// ProjectSerializer.ts
// Pure project (.rmproj) serialization: no Tauri, filesystem or canvas access,
// so it can be unit-tested and reused for editor state snapshots (undo/redo).
// File I/O lives in ProjectIO.ts; rebuilding Fabric objects on the canvas lives
// in LayerManager.loadProject, which passes a Fabric reviver to restoreProject.
import { barFromFabricGroup, BarMeter, isBarMeter } from "@/meters/bar";
import { LayerProperties, LayerType } from "@/types/layers";

export const PROJECT_VERSION = 2;
export const PROJECT_EXTENSION = "rmproj";

/**
 * Fabric properties that `toObject()` leaves out by default but that
 * LayerManager sets when it builds layers. Without them a reloaded layer would
 * get resize handles, lose its lock state, or rotate around the wrong point.
 */
export const EXTRA_FABRIC_PROPS = [
  "hasControls",
  "hasBorders",
  "selectable",
  "evented",
  "perPixelTargetFind",
  "centeredScaling",
  "centeredRotation",
  "lockScalingX",
  "lockScalingY",
  "lockMovementX",
  "lockMovementY",
  "lockRotation",
  "strokeUniform",
  "outerWidth",
  "outerHeight",
];

/** Plain, JSON-safe output of a Fabric object's `toObject()`. */
export type FabricData = Record<string, unknown>;

/** The part of a Fabric object the serializer uses. */
export interface SerializableObject {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  toObject(propertiesToInclude?: any[]): any;
  /** Our own data, for layers that have it (bars): saved instead of toObject(). */
  meter?: BarMeter;
  _objects?: unknown[];
}

/** The part of LayerManager's LayerConfig the serializer reads. */
export interface SerializableLayer {
  id: string;
  type: LayerType;
  name: string;
  visible: boolean;
  locked: boolean;
  measure: string;
  fontName: string;
  imageSrc: string;
  properties: LayerProperties[];
  fabricObject: SerializableObject;
  UIElements?: SerializableObject | null;
}

/** The skin background group: a dashed Rect (first child) plus a label. */
export interface SerializableBackground {
  left: number;
  top: number;
  width: number;
  height: number;
  _objects?: { width?: number; height?: number; fill?: unknown }[];
}

/**
 * Skin background as saved. `width`/`height` are the group's (what the INI
 * exporter reads); `rectWidth`/`rectHeight`/`fill` are the visible rectangle's.
 */
export interface SavedBackground {
  left: number;
  top: number;
  width: number;
  height: number;
  rectWidth: number;
  rectHeight: number;
  fill: string;
}

export interface SavedLayer {
  id: string;
  type: LayerType;
  name: string;
  visible: boolean;
  locked: boolean;
  measure: string;
  fontName: string;
  /**
   * Image of image/rotator layers: an absolute path, or a key of
   * `ProjectFile.images`. "" for other layers.
   */
  imageSrc: string;
  properties: LayerProperties[];
  /** Rainmeter-shaped data of bar layers, which have no `object`. */
  meter?: BarMeter;
  /** Fabric `toObject()` data of other layers. Images have no `src`: see `imageSrc`. */
  object?: FabricData;
  /** Rotator helper group (pivot, range, line), or null if the layer has none. */
  uiElements: FabricData | null;
}

export interface ProjectFile {
  version: typeof PROJECT_VERSION;
  app: "rainmeter-editor";
  background: SavedBackground | null;
  /** Bottom to top, the same order as LayerManager.layers. */
  layers: SavedLayer[];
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

// Deep copy through JSON, so a snapshot never shares arrays/objects with live
// layers and only holds what will actually be written to disk.
const toJsonData = <T>(value: T): T => JSON.parse(JSON.stringify(value));

const isImageData = (data: FabricData) =>
  typeof data.type === "string" && data.type.toLowerCase() === "image";

function serializeBackground(bg: SerializableBackground): SavedBackground {
  const rect = bg._objects?.[0];
  return {
    left: bg.left,
    top: bg.top,
    width: bg.width,
    height: bg.height,
    rectWidth: rect?.width ?? bg.width,
    rectHeight: rect?.height ?? bg.height,
    fill: typeof rect?.fill === "string" ? rect.fill : "#ffffff",
  };
}

function serializeLayer(layer: SerializableLayer): SavedLayer {
  const { meter } = layer.fabricObject;
  let object: FabricData | undefined;
  if (!meter) {
    object = toJsonData<FabricData>(
      layer.fabricObject.toObject(EXTRA_FABRIC_PROPS),
    );
    // The asset URL is derived from imageSrc on load (platform.imageUrl).
    if (layer.imageSrc && isImageData(object)) delete object.src;
  }

  let uiElements: FabricData | null = null;
  const ui = layer.UIElements;
  if (ui && (ui._objects?.length ?? 0) > 0) {
    const data: FabricData = toJsonData(ui.toObject(EXTRA_FABRIC_PROPS));
    // Shown only while the layer is selected: selection state, not project state.
    delete data.visible;
    uiElements = data;
  }

  return {
    id: layer.id,
    type: layer.type,
    name: layer.name,
    visible: layer.visible,
    locked: layer.locked,
    measure: layer.measure,
    fontName: layer.fontName,
    imageSrc: layer.imageSrc,
    properties: layer.properties.map((p) => ({
      property: p.property,
      value: p.value,
    })),
    ...(meter ? { meter: toJsonData(meter) } : { object }),
    uiElements,
  };
}

/** Snapshot the editor state as a versioned, JSON-safe project. */
export function serializeProject(state: {
  layers: SerializableLayer[];
  background: SerializableBackground | null | undefined;
}): ProjectFile {
  return {
    version: PROJECT_VERSION,
    app: "rainmeter-editor",
    background: state.background ? serializeBackground(state.background) : null,
    layers: state.layers.map(serializeLayer),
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

/** Format 1 stored bars as Fabric groups; later formats store a `meter`. */
function upgradeV1(layers: unknown[]): unknown[] {
  return layers.map((layer) => {
    if (!isRecord(layer) || layer.type !== LayerType.BAR) return layer;
    const { object, ...rest } = layer;
    const meter = isRecord(object) ? barFromFabricGroup(object) : null;
    return meter ? { ...rest, meter } : rest;
  });
}

/** Parse and validate project file text (or already-parsed JSON). */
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

  const bg = data.background;
  if (bg !== null && bg !== undefined) {
    const keys = ["left", "top", "width", "height", "rectWidth", "rectHeight"];
    if (!isRecord(bg) || keys.some((k) => typeof bg[k] !== "number")) {
      throw new ProjectFormatError("The project's skin background is invalid.");
    }
  }

  const layers = data.version === 1 ? upgradeV1(data.layers) : data.layers;
  layers.forEach((layer, i) => {
    if (
      !isRecord(layer) ||
      typeof layer.type !== "string" ||
      !LAYER_TYPES.has(layer.type) ||
      !(layer.type === LayerType.BAR
        ? isBarMeter(layer.meter)
        : isRecord(layer.object)) ||
      !Array.isArray(layer.properties)
    ) {
      throw new ProjectFormatError(`Layer ${i + 1} in the project is invalid.`);
    }
  });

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
    ...(data as unknown as ProjectFile),
    version: PROJECT_VERSION,
    layers: layers as SavedLayer[],
    background: (bg as SavedBackground | undefined) ?? null,
  };
}

export type RestoredLayer<T> = Omit<SavedLayer, "object" | "uiElements"> & {
  fabricObject: T;
  UIElements: T | null;
};

export interface RestoreDeps<T> {
  /** Turn saved Fabric data back into an object (Fabric's enlivenObjects in the app). */
  reviveObject: (data: FabricData, layer: SavedLayer) => Promise<T>;
  /** Build the object of a layer saved as our own data. */
  createMeter: (meter: BarMeter, layer: SavedLayer) => T;
  /** Image source to a URL the canvas can load. `data` is the image's object. */
  toAssetUrl: (source: string, data: FabricData) => string;
}

/**
 * Rebuild layer objects from a project without touching the canvas, so a
 * project that fails to load leaves the current one alone.
 */
export async function restoreProject<T>(
  project: ProjectFile,
  deps: RestoreDeps<T>,
): Promise<{ background: SavedBackground | null; layers: RestoredLayer<T>[] }> {
  const layers: RestoredLayer<T>[] = [];
  for (const saved of project.layers) {
    let fabricObject: T;
    if (saved.meter) {
      fabricObject = deps.createMeter(toJsonData(saved.meter), saved);
    } else {
      const objectData = toJsonData(saved.object ?? {});
      if (saved.imageSrc && isImageData(objectData)) {
        objectData.src = deps.toAssetUrl(saved.imageSrc, objectData);
      }
      fabricObject = await deps.reviveObject(objectData, saved);
    }
    const UIElements = saved.uiElements
      ? await deps.reviveObject(
          { ...toJsonData(saved.uiElements), visible: false },
          saved,
        )
      : null;
    layers.push({
      id: saved.id,
      type: saved.type,
      name: saved.name,
      visible: saved.visible,
      locked: saved.locked,
      measure: saved.measure,
      fontName: saved.fontName,
      imageSrc: saved.imageSrc,
      properties: toJsonData(saved.properties),
      fabricObject,
      UIElements,
    });
  }
  return { background: project.background, layers };
}

/** Font families used by text layers, to load before reviving them. */
export function projectFontFamilies(project: ProjectFile): string[] {
  const families = project.layers
    .filter((l) => l.type === LayerType.TEXT)
    .map((l) => l.object?.fontFamily)
    .filter((f): f is string => typeof f === "string" && f !== "");
  return [...new Set(families)];
}

// Shared layer types used by LayerManager, the panels and the exporter.
import type { Meter } from "@/meters";

export enum LayerType {
  TEXT = "text",
  SHAPE = "shape",
  IMAGE = "image",
  ROTATOR = "rotator",
  BAR = "bar",
}

export type ShapeSubType = "rect" | "circle" | "triangle" | "line";

/** How project formats 1 and 2 stored rotator and shape settings. */
export interface LayerProperties {
  property: string;
  value: string;
}

/** The skin's area. Layers are positioned relative to its top-left corner. */
export interface Skin {
  width: number;
  height: number;
  /** Preview color; exported skins are transparent. */
  fill: string;
}

export interface LayerConfig {
  id: string;
  /** Same as `meter.type`. */
  type: LayerType;
  name: string;
  visible: boolean;
  locked: boolean;
  /** Measure ID from measures.ts, or "". */
  measure: string;
  /** Image and rotator layers: see Platform.imageUrl. "" for other layers. */
  imageSrc: string;
  /** Position, size and look. Replaced, never modified, on every change. */
  meter: Meter;
}

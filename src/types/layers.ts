// Shared layer types used by LayerManager, React contexts and the exporter.
import type { FabricObject } from "fabric";

// Enum for layer types
export enum LayerType {
  TEXT = "text",
  SHAPE = "shape",
  IMAGE = "image",
  ROTATOR = "rotator",
  BAR = "bar",
}

// Sub-types of shapes
export type ShapeSubType = "rect" | "circle" | "triangle" | "line";

export interface LayerProperties {
  property: string;
  value: string;
}

// Interface for layer properties
export interface LayerConfig {
  id: string;
  // mmtype: string;
  type: LayerType;
  fabricObject: FabricObject;
  visible: boolean;
  locked: boolean;
  name: string;
  measure: string;
  fontName: string;
  imageSrc: string;
  UIElements: FabricObject;
  properties: LayerProperties[];
}

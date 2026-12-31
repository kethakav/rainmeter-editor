// How layers are shown in the panels: an icon and a name for each type.
import {
  Circle,
  CircleGauge,
  Image,
  LucideIcon,
  Minus,
  Slash,
  Square,
  Triangle,
  Type,
} from "lucide-react";
import type { Meter } from "@/meters";

const TYPES = {
  text: { name: "Text", icon: Type },
  image: { name: "Image", icon: Image },
  rotator: { name: "Rotator", icon: CircleGauge },
  bar: { name: "Bar", icon: Minus },
};

const SHAPES = {
  rect: { name: "Rectangle", icon: Square },
  circle: { name: "Circle", icon: Circle },
  triangle: { name: "Triangle", icon: Triangle },
  line: { name: "Line", icon: Slash },
};

export const layerLook = (meter: Meter): { name: string; icon: LucideIcon } =>
  meter.type === "shape" ? SHAPES[meter.shape] : TYPES[meter.type];

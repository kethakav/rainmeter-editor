import {
  ChartNoAxesColumn,
  Circle,
  CircleGauge,
  Image,
  LucideIcon,
  Slash,
  Square,
  Triangle,
  Type,
} from "lucide-react";

/** The panels' icon for each kind of layer, by `typeLabel(meter)`. */
export const LAYER_ICONS: Record<string, LucideIcon> = {
  Text: Type,
  Image,
  Rotator: CircleGauge,
  Bar: ChartNoAxesColumn,
  Rectangle: Square,
  Circle,
  Triangle,
  Line: Slash,
};

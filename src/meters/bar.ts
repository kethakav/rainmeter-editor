// The bar layer's own data, shaped like Rainmeter's Bar meter, and how to draw
// it. SkinIniBuilder exports it, ProjectSerializer saves it.
import { cssColor } from "./color";

export type BarOrientation = "horizontal" | "vertical";

export interface BarMeter {
  type: "bar";
  /** Top-left corner, relative to the skin. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rainmeter fills horizontal bars left to right, vertical ones bottom to top. */
  orientation: BarOrientation;
  /** Fill from the opposite end. */
  flip: boolean;
  /** Network bars: the speed that fills them, in megabits per second. */
  maxSpeed: number;
  /** Filled part (BarColor): "#rrggbb" and 0-1. */
  barColor: string;
  barOpacity: number;
  /** Whole meter behind it (SolidColor). */
  solidColor: string;
  solidOpacity: number;
}

/** How full bars look in the editor, where there is no live measure. */
export const BAR_PREVIEW_VALUE = 0.75;

export const newBar = (x: number, y: number): BarMeter => ({
  type: "bar",
  x: Math.round(x),
  y: Math.round(y),
  w: 200,
  h: 50,
  orientation: "horizontal",
  flip: false,
  maxSpeed: 100,
  barColor: "#ffa500",
  barOpacity: 1,
  solidColor: "#000000",
  solidOpacity: 1,
});

/** The filled part of a w × h bar at `value` (0-1), relative to its corner. */
export function barFill(
  bar: Pick<BarMeter, "w" | "h" | "orientation" | "flip">,
  value: number,
) {
  const part = Math.min(1, Math.max(0, value));
  if (bar.orientation === "horizontal") {
    const w = bar.w * part;
    return { x: bar.flip ? bar.w - w : 0, y: 0, w, h: bar.h };
  }
  const h = bar.h * part;
  return { x: 0, y: bar.flip ? 0 : bar.h - h, w: bar.w, h };
}

type BarContext = Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect">;

/** Draw the bar with its top-left corner at the context's origin. */
export function drawBar(
  ctx: BarContext,
  bar: BarMeter,
  value = BAR_PREVIEW_VALUE,
) {
  ctx.fillStyle = cssColor(bar.solidColor, bar.solidOpacity);
  ctx.fillRect(0, 0, bar.w, bar.h);
  const fill = barFill(bar, value);
  ctx.fillStyle = cssColor(bar.barColor, bar.barOpacity);
  ctx.fillRect(fill.x, fill.y, fill.w, fill.h);
}

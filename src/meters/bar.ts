// The bar layer's own data, shaped like Rainmeter's Bar meter, and how to draw
// it. Pure: no Fabric or DOM, so it can be unit-tested. BarObject.ts puts it on
// the canvas, SkinIniBuilder exports it, ProjectSerializer saves it.

export type BarOrientation = "horizontal" | "vertical";

export interface BarMeter {
  type: "bar";
  /** Top-left corner on the canvas (the export makes it relative to the skin). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rainmeter fills horizontal bars left to right, vertical ones bottom to top. */
  orientation: BarOrientation;
  /** Fill from the opposite end. */
  flip: boolean;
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
  x,
  y,
  w: 200,
  h: 50,
  orientation: "horizontal",
  flip: false,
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

type BarContext = Pick<
  CanvasRenderingContext2D,
  "fillStyle" | "globalAlpha" | "fillRect"
>;

/** Draw the bar with its top-left corner at the context's origin. */
export function drawBar(
  ctx: BarContext,
  bar: BarMeter,
  value = BAR_PREVIEW_VALUE,
) {
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * bar.solidOpacity;
  ctx.fillStyle = bar.solidColor;
  ctx.fillRect(0, 0, bar.w, bar.h);
  const fill = barFill(bar, value);
  ctx.globalAlpha = alpha * bar.barOpacity;
  ctx.fillStyle = bar.barColor;
  ctx.fillRect(fill.x, fill.y, fill.w, fill.h);
  ctx.globalAlpha = alpha;
}

export function isBarMeter(value: unknown): value is BarMeter {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    v.type === "bar" &&
    ["x", "y", "w", "h", "barOpacity", "solidOpacity"].every((k) =>
      Number.isFinite(v[k]),
    ) &&
    (v.orientation === "horizontal" || v.orientation === "vertical") &&
    typeof v.flip === "boolean" &&
    typeof v.barColor === "string" &&
    typeof v.solidColor === "string"
  );
}

/**
 * Bar from project format 1, which stored a Fabric group of two rectangles:
 * [background, foreground]. Resizing scaled the group. Null if it isn't one.
 */
export function barFromFabricGroup(
  group: Record<string, unknown>,
): BarMeter | null {
  const [solid, bar] = Array.isArray(group.objects)
    ? (group.objects as Record<string, unknown>[])
    : [];
  if (!solid || !bar) return null;
  const n = (v: unknown, fallback: number) =>
    typeof v === "number" ? v : fallback;
  const size = (side: "width" | "height", scale: "scaleX" | "scaleY") => {
    const by = n(group[scale], 1);
    const total = n(group[side], 0);
    const inner = n(solid[side], total);
    // Fabric counted an invisible 1px stroke: a 200px bar was a 201px group.
    return by === 1 && total === inner + 1 ? inner : total * by;
  };
  const w = size("width", "scaleX");
  const h = size("height", "scaleY");
  const color = (v: unknown) => (typeof v === "string" ? v : "#000000");
  return {
    ...newBar(
      n(group.left, 0) - (group.originX === "center" ? w / 2 : 0),
      n(group.top, 0) - (group.originY === "center" ? h / 2 : 0),
    ),
    w,
    h,
    barColor: color(bar.fill),
    barOpacity: n(bar.opacity, 1),
    solidColor: color(solid.fill),
    solidOpacity: n(solid.opacity, 1),
  };
}

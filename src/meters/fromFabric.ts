// Turns the Fabric.js objects in project formats 1 and 2 into our own data.
// Those versions saved Fabric's `toObject()` output. Results are in the old
// canvas coordinates; the caller makes them relative to the skin.
import type { ShapeSubType } from "@/types/layers";
import { newBar } from "./bar";
import { Point, rotate } from "./frame";
import type { Meter } from "./index";
import { newImage } from "./image";
import { newRotator } from "./rotator";
import { newShape } from "./shape";
import { newText } from "./text";

type Data = Record<string, unknown>;

const n = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const s = (value: unknown, fallback: string) =>
  typeof value === "string" ? value : fallback;

/** Fabric colors: "#rrggbb", "rgb(a)(...)" or the name "black". */
function color(value: unknown, opacity = 1): [hex: string, opacity: number] {
  const text = s(value, "#000000");
  const rgba = text.match(
    /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)/,
  );
  if (rgba) {
    const hex = rgba
      .slice(1, 4)
      .map((v) => Number(v).toString(16).padStart(2, "0"));
    return [`#${hex.join("")}`, rgba[4] === undefined ? 1 : Number(rgba[4])];
  }
  return [/^#[0-9a-f]{6}$/i.test(text) ? text : "#000000", opacity];
}

/**
 * Middle of a w × h object. `left`/`top` is the point named by its origin,
 * which it also turns around.
 */
function middle(object: Data, w: number, h: number, origin: string): Point {
  const at = { x: n(object.left, 0), y: n(object.top, 0) };
  const shift = (name: unknown, near: string, size: number) =>
    name === near ? size / 2 : name === "center" ? 0 : -size / 2;
  return rotate(
    {
      x: at.x + shift(object.originX ?? origin, "left", w),
      y: at.y + shift(object.originY ?? origin, "top", h),
    },
    n(object.angle, 0),
    at,
  );
}

function text(object: Data): Meter {
  // Text anchored top-left needs no size; otherwise find that corner.
  const [w, h] = [n(object.width, 0), n(object.height, 0)];
  const angle = n(object.angle, 0);
  const isTopLeft =
    (object.originX ?? "left") === "left" &&
    (object.originY ?? "top") === "top";
  const c = middle(object, w, h, "left");
  const corner = isTopLeft
    ? { x: n(object.left, 0), y: n(object.top, 0) }
    : rotate({ x: c.x - w / 2, y: c.y - h / 2 }, angle, c);
  const [hex, opacity] = color(object.fill, n(object.opacity, 1));
  return {
    ...newText(0, 0, s(object.text, ""), s(object.fontFamily, "Arial")),
    ...corner,
    fontSize: n(object.fontSize, 24),
    color: hex,
    opacity,
    angle,
  };
}

function image(object: Data): Meter {
  const w = n(object.width, 0) * n(object.scaleX, 1);
  const h = n(object.height, 0) * n(object.scaleY, 1);
  const c = middle(object, w, h, "center");
  return {
    ...newImage(c, { width: w, height: h }),
    x: c.x - w / 2,
    y: c.y - h / 2,
    w,
    h,
    angle: n(object.angle, 0),
  };
}

function rotator(object: Data, prop: (name: string) => unknown): Meter {
  const size = { width: n(object.width, 0), height: n(object.height, 0) };
  // Old versions turned the picture around its own middle.
  const c = middle({ ...object, angle: 0 }, size.width, size.height, "center");
  return {
    ...newRotator(c, size),
    x: c.x - size.width / 2,
    y: c.y - size.height / 2,
    offsetX: n(Number(prop("offsetX")), 0),
    offsetY: n(Number(prop("offsetY")), 0),
    startAngle: n(Number(prop("startAngle")), 0),
    rotationAngle: n(Number(prop("rotationAngle")), 90),
  };
}

/** A group of two rectangles: [background, foreground]. Resizing scaled it. */
function bar(group: Data): Meter | null {
  const [solid, filled] = Array.isArray(group.objects)
    ? (group.objects as Data[])
    : [];
  if (!solid || !filled) return null;
  const size = (side: "width" | "height", scale: "scaleX" | "scaleY") => {
    const by = n(group[scale], 1);
    const total = n(group[side], 0);
    const inner = n(solid[side], total);
    // Fabric counted an invisible 1px stroke: a 200px bar was a 201px group.
    return by === 1 && total === inner + 1 ? inner : total * by;
  };
  const [w, h] = [size("width", "scaleX"), size("height", "scaleY")];
  const c = middle(group, w, h, "left");
  const [barColor, barOpacity] = color(filled.fill, n(filled.opacity, 1));
  const [solidColor, solidOpacity] = color(solid.fill, n(solid.opacity, 1));
  return {
    ...newBar(0, 0),
    x: c.x - w / 2,
    y: c.y - h / 2,
    w,
    h,
    barColor,
    barOpacity,
    solidColor,
    solidOpacity,
  };
}

const SHAPES: ShapeSubType[] = ["rect", "circle", "triangle", "line"];

function shape(object: Data, prop: (name: string) => unknown): Meter {
  const kind = SHAPES.find((k) => k === prop("shapeType")) ?? "rect";
  const strokeWidth = n(object.strokeWidth, 0);
  const w = n(object.width, 100) * n(object.scaleX, 1);
  const h = kind === "line" ? 0 : n(object.height, 100) * n(object.scaleY, 1);
  // Fabric's box includes the stroke, ours doesn't.
  const c = middle(object, w + strokeWidth, h + strokeWidth, "center");
  const [strokeColor, strokeOpacity] = color(object.stroke);
  const [fillColor, fillOpacity] = color(object.fill, n(object.opacity, 1));
  return {
    ...newShape(kind, c),
    x: c.x - w / 2,
    y: c.y - h / 2,
    w,
    h,
    angle: n(object.angle, 0),
    radius: n(object.rx, 0),
    fillColor,
    fillOpacity,
    strokeColor,
    strokeOpacity,
    strokeWidth,
  };
}

/** Null if the object doesn't fit the layer type. */
export function meterFromFabric(
  type: string,
  object: Data,
  properties: { property: string; value: string }[],
): Meter | null {
  const prop = (name: string) =>
    properties.find((p) => p.property === name)?.value;
  if (type === "text") return text(object);
  if (type === "image") return image(object);
  if (type === "rotator") return rotator(object, prop);
  if (type === "bar") return bar(object);
  if (type === "shape") return shape(object, prop);
  return null;
}

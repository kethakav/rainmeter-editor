// Shape layers: Rainmeter's Shape meter with one shape in it.
import type { ShapeSubType } from "@/types/layers";
import { cssColor } from "./color";
import { boxCenter, Point } from "./frame";

export interface ShapeMeter {
  type: "shape";
  shape: ShapeSubType;
  /** Top-left corner before turning, relative to the skin. The stroke is centered on the edge. */
  x: number;
  y: number;
  w: number;
  /** 0 for lines, whose thickness is the stroke width. */
  h: number;
  /** Clockwise around the middle, in degrees. */
  angle: number;
  /** Corner radius of rectangles. */
  radius: number;
  fillColor: string;
  fillOpacity: number;
  strokeColor: string;
  strokeOpacity: number;
  strokeWidth: number;
}

const COLORS: Record<ShapeSubType, [fill: string, stroke: string]> = {
  rect: ["#4a90d9", "#2c5f8a"],
  circle: ["#50b86c", "#2d7a42"],
  triangle: ["#e05d5d", "#9b2c2c"],
  line: ["#333333", "#333333"],
};

export function newShape(shape: ShapeSubType, center: Point): ShapeMeter {
  const isLine = shape === "line";
  const [w, h] = isLine ? [150, 0] : [100, 100];
  const [fillColor, strokeColor] = COLORS[shape];
  return {
    type: "shape",
    shape,
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    w,
    h,
    angle: 0,
    radius: 0,
    fillColor,
    fillOpacity: 1,
    strokeColor,
    strokeOpacity: 1,
    strokeWidth: isLine ? 3 : 2,
  };
}

export function drawShape(ctx: CanvasRenderingContext2D, m: ShapeMeter) {
  const { x, y } = boxCenter(m);
  ctx.translate(x, y);
  ctx.rotate((m.angle * Math.PI) / 180);
  ctx.translate(-m.w / 2, -m.h / 2);
  ctx.beginPath();
  if (m.shape === "rect") {
    ctx.roundRect(0, 0, m.w, m.h, Math.min(m.radius, m.w / 2, m.h / 2));
  } else if (m.shape === "circle") {
    ctx.ellipse(m.w / 2, m.h / 2, m.w / 2, m.h / 2, 0, 0, 2 * Math.PI);
  } else if (m.shape === "triangle") {
    ctx.moveTo(m.w / 2, 0);
    ctx.lineTo(m.w, m.h);
    ctx.lineTo(0, m.h);
    ctx.closePath();
  } else {
    ctx.moveTo(0, 0);
    ctx.lineTo(m.w, 0);
  }
  if (m.shape !== "line") {
    ctx.fillStyle = cssColor(m.fillColor, m.fillOpacity);
    ctx.fill();
  }
  if (m.strokeWidth > 0) {
    ctx.lineWidth = m.strokeWidth;
    ctx.strokeStyle = cssColor(m.strokeColor, m.strokeOpacity);
    ctx.stroke();
  }
}

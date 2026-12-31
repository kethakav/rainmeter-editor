// Rotator layers: Rainmeter's Rotator meter, a picture turning around a point.
import type { Frame, Point } from "./frame";
import { rotate } from "./frame";

export interface RotatorMeter {
  type: "rotator";
  /** Top-left corner of the picture before turning, relative to the skin. */
  x: number;
  y: number;
  /** The picture's own size: Rainmeter never resizes a Rotator's picture. */
  w: number;
  h: number;
  /** The turning point, from the middle of the picture. */
  offsetX: number;
  offsetY: number;
  /** Degrees, clockwise: at 0%, and the turn from there to 100%. */
  startAngle: number;
  rotationAngle: number;
  /** Network rotators: the speed that is 100%, in megabits per second. */
  maxSpeed: number;
}

export const newRotator = (
  center: Point,
  size: { width: number; height: number },
): RotatorMeter => ({
  type: "rotator",
  x: Math.round(center.x - size.width / 2),
  y: Math.round(center.y - size.height / 2),
  w: size.width,
  h: size.height,
  offsetX: 0,
  offsetY: 0,
  startAngle: 0,
  rotationAngle: 90,
  maxSpeed: 100,
});

/** The turning point, relative to the skin. */
export const pivot = (m: RotatorMeter): Point => ({
  x: m.x + m.w / 2 + m.offsetX,
  y: m.y + m.h / 2 + m.offsetY,
});

export const rotatorFrame = (m: RotatorMeter): Frame => ({
  x: m.x,
  y: m.y,
  w: m.w,
  h: m.h,
  angle: m.startAngle,
  anchor: pivot(m),
});

/** Move the turning point and leave the picture where it is on screen. */
export function movePivot(
  m: RotatorMeter,
  to: Point,
): Pick<RotatorMeter, "x" | "y" | "offsetX" | "offsetY"> {
  const middle = { x: m.x + m.w / 2, y: m.y + m.h / 2 };
  const shown = rotate(middle, m.startAngle, pivot(m));
  // The middle before turning, for the new turning point.
  const c = rotate(shown, -m.startAngle, to);
  const x = Math.round(c.x - m.w / 2);
  const y = Math.round(c.y - m.h / 2);
  return {
    x,
    y,
    offsetX: Math.round(to.x - x - m.w / 2),
    offsetY: Math.round(to.y - y - m.h / 2),
  };
}

export function drawRotator(
  ctx: CanvasRenderingContext2D,
  m: RotatorMeter,
  image: CanvasImageSource,
) {
  const p = pivot(m);
  ctx.translate(p.x, p.y);
  ctx.rotate((m.startAngle * Math.PI) / 180);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, m.x - p.x, m.y - p.y, m.w, m.h);
}

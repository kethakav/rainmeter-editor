// The math of selection handles: where they are and what dragging them does to
// a meter. Pure, so it can be unit-tested.
import type { Meter } from "@/meters";
import {
  boxCenter,
  Frame,
  framePoint,
  Point,
  rotate,
  turnAroundMiddle,
} from "@/meters/frame";
import { movePivot, pivot } from "@/meters/rotator";

export type Handle =
  /** `fx`/`fy`: which edge or corner, from 0 (left/top) to 1 (right/bottom). */
  | { kind: "size"; fx: number; fy: number }
  | { kind: "turn" }
  | { kind: "pivot" };

export type PlacedHandle = Handle & { at: Point };

const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const EDGES = [
  [0.5, 0],
  [1, 0.5],
  [0.5, 1],
  [0, 0.5],
];

/** Shorter than this on screen, a side gets no handle in its middle. */
const MIN_EDGE = 40;
/** Distance of the turn handle from the frame, on screen. */
const TURN_DISTANCE = 26;

const isLine = (meter: Meter) =>
  meter.type === "shape" && meter.shape === "line";

/**
 * `zoom` keeps distances the same on screen at every zoom level. While cropping,
 * there are only handles for the sides.
 */
export function placeHandles(
  meter: Meter,
  frame: Frame,
  zoom: number,
  isCropping = false,
): PlacedHandle[] {
  if (meter.type === "rotator") return [{ kind: "pivot", at: pivot(meter) }];
  const places: number[][] = [];
  if (isLine(meter)) places.push([0, 0.5], [1, 0.5]);
  else if (meter.type !== "text") {
    places.push(...CORNERS);
    for (const [fx, fy] of EDGES) {
      const side = fy === 0.5 ? frame.h : frame.w;
      if (side * zoom >= MIN_EDGE) places.push([fx, fy]);
    }
  }
  const handles: PlacedHandle[] = places.map(([fx, fy]) => ({
    kind: "size",
    fx,
    fy,
    at: framePoint(frame, fx, fy),
  }));
  if (meter.type !== "bar" && !isCropping) {
    const above = -TURN_DISTANCE / zoom / (frame.h || 1);
    handles.push({ kind: "turn", at: framePoint(frame, 0.5, above) });
  }
  return handles;
}

export interface ResizeOptions {
  /** Keep the proportions (corner handles only). */
  keepRatio: boolean;
}

/** Drag a size handle by (dx, dy). The opposite side stays where it is. */
export function resize<M extends Exclude<Meter, { type: "text" | "rotator" }>>(
  meter: M,
  frame: Frame,
  { fx, fy }: { fx: number; fy: number },
  by: Point,
  { keepRatio }: ResizeOptions,
): Pick<M, "x" | "y" | "w" | "h"> {
  const line = isLine(meter);
  // The drag along the box's own sides; which way each side grows.
  const local = rotate(by, -frame.angle, { x: 0, y: 0 });
  const [gx, gy] = [Math.sign(fx - 0.5), line ? 0 : Math.sign(fy - 0.5)];
  let w = Math.max(1, frame.w + gx * local.x);
  let h = line ? 0 : Math.max(1, frame.h + gy * local.y);
  if (keepRatio && gx && gy && frame.w > 0 && frame.h > 0) {
    const scale = Math.max(w / frame.w, h / frame.h);
    [w, h] = [frame.w * scale, frame.h * scale];
  }
  [w, h] = [Math.max(1, Math.round(w)), line ? 0 : Math.max(1, Math.round(h))];
  // The middle moves by half the growth, along the turned sides.
  const shift = rotate(
    { x: (gx * (w - frame.w)) / 2, y: (gy * (h - frame.h)) / 2 },
    frame.angle,
    { x: 0, y: 0 },
  );
  const c = boxCenter(frame);
  return {
    x: Math.round(c.x + shift.x - w / 2),
    y: Math.round(c.y + shift.y - h / 2),
    w,
    h,
  };
}

/**
 * Turn around the middle of the frame, following the pointer. Whole degrees;
 * `step` (e.g. 15) snaps to its multiples.
 */
export function turn(
  frame: Frame,
  from: Point,
  to: Point,
  step = 1,
  position: Point = frame,
): Point & { angle: number } {
  const middle = framePoint(frame, 0.5, 0.5);
  const direction = (p: Point) =>
    (Math.atan2(p.y - middle.y, p.x - middle.x) * 180) / Math.PI;
  const angle = frame.angle + direction(to) - direction(from);
  const snapped = Math.round(angle / step) * step;
  const next = turnAroundMiddle(frame, ((snapped % 360) + 360) % 360, position);
  // Dragging gives whole pixels, but doesn't touch positions that stay.
  const whole = (to: number, from: number) =>
    to === from ? to : Math.round(to);
  return {
    ...next,
    x: whole(next.x, position.x),
    y: whole(next.y, position.y),
  };
}

export { movePivot };

/** Lines that moving edges snap to, per axis. */
export interface SnapLines {
  x: number[];
  y: number[];
}

/**
 * How far to move so that one of `edges` lands on a line, if one is within
 * `reach`, and which line that is.
 */
export function snap(
  edges: number[],
  lines: number[],
  reach: number,
): { by: number; line: number | null } {
  let best: { by: number; line: number | null } = { by: 0, line: null };
  let distance = reach;
  for (const line of lines) {
    for (const edge of edges) {
      const d = Math.abs(line - edge);
      if (d <= distance && (best.line === null || d < distance)) {
        distance = d;
        best = { by: line - edge, line };
      }
    }
  }
  return best;
}

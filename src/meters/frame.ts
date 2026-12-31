// Where a meter is: a box turned around a point. Selection, handles, hit
// testing and snapping all work on frames.

export interface Point {
  x: number;
  y: number;
}

export interface Box extends Point {
  w: number;
  h: number;
}

export interface Frame extends Box {
  /** Clockwise, in degrees. */
  angle: number;
  /** The point the box turns around. */
  anchor: Point;
}

const RAD = Math.PI / 180;

export function rotate(point: Point, angle: number, around: Point): Point {
  if (angle === 0) return { x: point.x, y: point.y };
  const [sin, cos] = [Math.sin(angle * RAD), Math.cos(angle * RAD)];
  const [dx, dy] = [point.x - around.x, point.y - around.y];
  return {
    x: around.x + dx * cos - dy * sin,
    y: around.y + dx * sin + dy * cos,
  };
}

export const boxCenter = (box: Box): Point => ({
  x: box.x + box.w / 2,
  y: box.y + box.h / 2,
});

/** Frame of a box that turns around its middle. */
export const centeredFrame = (box: Box & { angle: number }): Frame => ({
  x: box.x,
  y: box.y,
  w: box.w,
  h: box.h,
  angle: box.angle,
  anchor: boxCenter(box),
});

/** A point of the frame, from fractions of its size: (0, 0) is the top left. */
export const framePoint = (frame: Frame, fx: number, fy: number): Point =>
  rotate(
    { x: frame.x + frame.w * fx, y: frame.y + frame.h * fy },
    frame.angle,
    frame.anchor,
  );

/**
 * Turn a frame to `angle` around its middle. Text turns around its corner in
 * Rainmeter, so its position has to move along to keep the middle in place;
 * frames anchored in their middle keep theirs. `position` is the meter's X/Y if
 * that isn't the frame's corner (centered or right-aligned text).
 */
export function turnAroundMiddle(
  frame: Frame,
  angle: number,
  position: Point = frame,
): Point & { angle: number } {
  const middle = framePoint(frame, 0.5, 0.5);
  const anchor = rotate(frame.anchor, angle - frame.angle, middle);
  return {
    x: position.x + anchor.x - frame.anchor.x,
    y: position.y + anchor.y - frame.anchor.y,
    angle,
  };
}

/** Corners in drawing order. */
export const corners = (frame: Frame): Point[] =>
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([x, y]) => framePoint(frame, x, y));

/** Upright box around the turned frame. */
export function bounds(frame: Frame): Box {
  const points = corners(frame);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** True if the point is inside, or within `slack` of, the frame. */
export function contains(frame: Frame, point: Point, slack = 0): boolean {
  const p = rotate(point, -frame.angle, frame.anchor);
  return (
    p.x >= frame.x - slack &&
    p.x <= frame.x + frame.w + slack &&
    p.y >= frame.y - slack &&
    p.y <= frame.y + frame.h + slack
  );
}

import { describe, expect, it } from "vitest";
import { newBar } from "@/meters/bar";
import {
  centeredFrame,
  contains,
  Frame,
  framePoint,
  rotate,
  turnAroundMiddle,
} from "@/meters/frame";
import { newImage } from "@/meters/image";
import { movePivot, newRotator, pivot, rotatorFrame } from "@/meters/rotator";
import { newShape } from "@/meters/shape";
import { placeHandles, resize, snap, turn } from "./handles";

const rect = { ...newShape("rect", { x: 100, y: 100 }), w: 80, h: 40 };

describe("resize", () => {
  const frame = centeredFrame(rect);
  const free = { keepRatio: false };

  it("moves the dragged side only", () => {
    const by = { x: 10, y: 6 };
    expect(resize(rect, frame, { fx: 1, fy: 1 }, by, free)).toEqual({
      x: 50,
      y: 50,
      w: 90,
      h: 46,
    });
    expect(resize(rect, frame, { fx: 0, fy: 0.5 }, by, free)).toEqual({
      x: 60,
      y: 50,
      w: 70,
      h: 40,
    });
  });

  it("keeps the opposite corner of a turned box in place", () => {
    for (const angle of [30, 90, 200]) {
      const turned = { ...rect, angle };
      const before = centeredFrame(turned);
      const next = resize(
        turned,
        before,
        { fx: 1, fy: 1 },
        { x: 25, y: 14 },
        free,
      );
      const after = centeredFrame({ ...turned, ...next });
      const [a, b] = [framePoint(before, 0, 0), framePoint(after, 0, 0)];
      // Sizes and positions are whole pixels, so allow for rounding.
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1.5);
    }
  });

  it("can keep the proportions, and never gets smaller than 1px", () => {
    const corner = { fx: 1, fy: 1 };
    const big = resize(
      rect,
      frame,
      corner,
      { x: 80, y: 0 },
      { keepRatio: true },
    );
    expect([big.w, big.h]).toEqual([160, 80]);
    const small = resize(rect, frame, corner, { x: -500, y: -500 }, free);
    expect(small).toMatchObject({ x: 50, y: 50, w: 1, h: 1 });
  });

  it("changes only the length of lines", () => {
    const line = newShape("line", { x: 100, y: 100 });
    const by = { x: 10, y: 30 };
    const next = resize(
      line,
      centeredFrame(line),
      { fx: 1, fy: 0.5 },
      by,
      free,
    );
    expect(next).toEqual({ x: 25, y: 100, w: 160, h: 0 });
  });
});

describe("turn", () => {
  const frame = centeredFrame(rect); // Around (90, 70).
  it("follows the pointer around the middle", () => {
    const from = { x: 90, y: 0 };
    expect(turn(frame, from, { x: 160, y: 70 })).toEqual({
      x: rect.x,
      y: rect.y,
      angle: 90,
    });
    expect(turn(frame, from, { x: 20, y: 70 })).toMatchObject({ angle: 270 });
    expect(turn(frame, from, { x: 158, y: 66 }, 15)).toMatchObject({
      angle: 90,
    });
  });

  it("keeps the middle of text in place, though it turns around its corner", () => {
    const text = (at: { x: number; y: number; angle: number }): Frame => ({
      ...{ w: 120, h: 30 },
      ...at,
      anchor: { x: at.x, y: at.y },
    });
    const before = text({ x: 40, y: 60, angle: 20 });
    const middle = framePoint(before, 0.5, 0.5);
    const off = (at: ReturnType<typeof turn>) => {
      const after = framePoint(text(at), 0.5, 0.5);
      return Math.hypot(after.x - middle.x, after.y - middle.y);
    };
    expect(off(turnAroundMiddle(before, 200))).toBeCloseTo(0);
    const right = { x: middle.x + 50, y: middle.y };
    const below = { x: middle.x, y: middle.y + 50 };
    const dragged = turn(before, right, below);
    expect(dragged.angle).toBe(110);
    expect(Number.isInteger(dragged.x) && Number.isInteger(dragged.y)).toBe(
      true,
    );
    expect(off(dragged)).toBeLessThan(1); // Rounded to whole pixels.
  });
});

it("moving a rotator's turning point leaves the picture in place", () => {
  const size = { width: 20, height: 100 };
  const before = {
    ...newRotator({ x: 200, y: 150 }, size),
    offsetY: 40,
    startAngle: 90,
  };
  const to = { x: 230, y: 180 };
  const after = { ...before, ...movePivot(before, to) };
  expect(pivot(after)).toEqual(to);
  const [a, b] = [before, after].map((m) =>
    framePoint(rotatorFrame(m), 0.5, 0.5),
  );
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1);
});

it("offers the handles each layer can use", () => {
  const kinds = (meter: Parameters<typeof placeHandles>[0], zoom = 1) => {
    const frame = centeredFrame({ angle: 0, w: 10, h: 10, ...meter });
    return placeHandles(meter, frame, zoom).map((h) => h.kind);
  };
  const count = (list: string[], kind: string) =>
    list.filter((k) => k === kind).length;
  const image = kinds(newImage({ x: 0, y: 0 }, { width: 90, height: 90 }));
  expect([count(image, "size"), count(image, "turn")]).toEqual([8, 1]);
  const bar = { ...newBar(0, 0), h: 10 };
  expect(kinds(bar)).toEqual(Array(6).fill("size")); // No room beside it.
  expect(kinds(bar, 4)).toHaveLength(8);
  expect(kinds(newShape("line", { x: 0, y: 0 }))).toHaveLength(3);
});

it("snaps to the nearest line within reach", () => {
  expect(snap([12, 50], [10, 53], 5)).toEqual({ by: -2, line: 10 });
  expect(snap([12], [20], 5)).toEqual({ by: 0, line: null });
  expect(snap([10], [10], -1)).toEqual({ by: 0, line: null });
});

it("finds points inside turned frames", () => {
  const frame = centeredFrame({ x: 0, y: 0, w: 100, h: 10, angle: 90 });
  expect(contains(frame, { x: 50, y: 50 })).toBe(true);
  expect(contains(frame, { x: 90, y: 5 })).toBe(false);
  expect(contains(frame, { x: 57, y: 5 }, 3)).toBe(true);
  expect(rotate({ x: 1, y: 0 }, 90, { x: 0, y: 0 }).y).toBeCloseTo(1);
});

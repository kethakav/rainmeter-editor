import { describe, expect, it } from "vitest";
import { centeredFrame, framePoint } from "./frame";
import { cropEdges, dragCrop, ImageMeter, newImage, setCrop } from "./image";
import { tintPixels } from "./tint";

const picture = { width: 200, height: 100 };
// Shown at half size, from (0, 0) to (100, 50).
const image: ImageMeter = {
  ...newImage({ x: 50, y: 25 }, { width: 100, height: 50 }),
};
const apply = (m: ImageMeter, change: Partial<ImageMeter>): ImageMeter => ({
  ...m,
  ...change,
});

describe("crop", () => {
  it("keeps the scale and leaves the visible part in place", () => {
    const edges = { left: 40, top: 20, right: 200, bottom: 100 };
    expect(setCrop(image, picture, edges)).toEqual({
      x: 20,
      y: 10,
      w: 80,
      h: 40,
      cropX: 40,
      cropY: 20,
      cropW: 160,
      cropH: 80,
    });
  });

  it("can be undone by setting the whole picture", () => {
    const edges = { left: 40, top: 20, right: 180, bottom: 90 };
    const cropped = apply(image, setCrop(image, picture, edges));
    const whole = { left: -5, top: 0, right: 999, bottom: 100 };
    expect(apply(cropped, setCrop(cropped, picture, whole))).toEqual(image);
  });

  it("follows the handles, inside the picture", () => {
    const right = dragCrop(
      image,
      picture,
      { fx: 1, fy: 0.5 },
      { x: -25, y: 9 },
    );
    expect(right).toMatchObject({ x: 0, w: 75, cropX: 0, cropW: 150, h: 50 });
    const out = dragCrop(image, picture, { fx: 0, fy: 0 }, { x: -30, y: -30 });
    expect(out).toMatchObject({ x: 0, y: 0, w: 100, h: 50, cropW: 0 });
    const past = dragCrop(image, picture, { fx: 0, fy: 0.5 }, { x: 500, y: 0 });
    expect(past).toMatchObject({ cropX: 199, cropW: 1 });
  });

  it("keeps the opposite corner of a turned picture in place", () => {
    const turned = { ...image, angle: 90 };
    const next = dragCrop(turned, picture, { fx: 1, fy: 1 }, { x: 10, y: -20 });
    const after = apply(turned, next);
    const corner = (m: ImageMeter) => framePoint(centeredFrame(m), 0, 0);
    const [a, b] = [corner(turned), corner(after)];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1.5);
    // A quarter turn: down is the picture's right, left is its bottom.
    expect(after).toMatchObject({ cropW: 160, cropH: 80 });
  });

  it("moves the picture behind the crop, up to its edges", () => {
    const edges = { left: 40, top: 20, right: 140, bottom: 70 };
    const cropped = apply(image, setCrop(image, picture, edges));
    const moved = dragCrop(cropped, picture, null, { x: 10, y: -100 });
    expect(moved).toEqual({ cropX: 20, cropY: 50 });
    expect(cropEdges(apply(cropped, moved), picture)).toEqual({
      left: 20,
      top: 50,
      right: 120,
      bottom: 100,
    });
  });
});

it("tints after taking the color out, and leaves transparency alone", () => {
  const pixels = () => new Uint8ClampedArray([200, 100, 50, 128]);
  const tinted = pixels();
  tintPixels(tinted, "#ff8000", false);
  expect([...tinted]).toEqual([200, 50, 0, 128]);
  const grey = pixels();
  tintPixels(grey, "#ff0000", true);
  expect([...grey]).toEqual([124, 0, 0, 128]);
});

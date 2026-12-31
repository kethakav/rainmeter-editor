import { describe, expect, it } from "vitest";
import { barFill, drawBar, newBar } from "./bar";

describe("barFill", () => {
  const size = { w: 200, h: 40 };
  it.each([
    ["horizontal", false, { x: 0, y: 0, w: 50, h: 40 }],
    ["horizontal", true, { x: 150, y: 0, w: 50, h: 40 }],
    ["vertical", false, { x: 0, y: 30, w: 200, h: 10 }],
    ["vertical", true, { x: 0, y: 0, w: 200, h: 10 }],
  ] as const)("%s, flip %s", (orientation, flip, expected) => {
    expect(barFill({ ...size, orientation, flip }, 0.25)).toEqual(expected);
  });

  it("stays inside the bar", () => {
    const bar = newBar(0, 0);
    expect(barFill(bar, 2).w).toBe(200);
    expect(barFill(bar, -1).w).toBe(0);
  });
});

it("draws the background, then the filled part", () => {
  const calls: unknown[] = [];
  const ctx = {
    fillStyle: "",
    fillRect(...rect: number[]) {
      calls.push([this.fillStyle, ...rect]);
    },
  };
  drawBar(ctx, { ...newBar(10, 20), barOpacity: 0.5 }, 0.5);
  expect(calls).toEqual([
    ["rgba(0,0,0,1)", 0, 0, 200, 50],
    ["rgba(255,165,0,0.5)", 0, 0, 100, 50],
  ]);
});

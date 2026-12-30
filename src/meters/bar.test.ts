import { describe, expect, it } from "vitest";
import { barFill, barFromFabricGroup, drawBar, newBar } from "./bar";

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

it("draws the background, then the filled part, each with its opacity", () => {
  const calls: unknown[] = [];
  const ctx = {
    fillStyle: "",
    globalAlpha: 0.5,
    fillRect(...rect: number[]) {
      calls.push([this.fillStyle, this.globalAlpha, ...rect]);
    },
  };
  drawBar(ctx, { ...newBar(10, 20), barOpacity: 0.5 }, 0.5);
  expect(calls).toEqual([
    ["#000000", 0.5, 0, 0, 200, 50],
    ["#ffa500", 0.25, 0, 0, 100, 50],
  ]);
  expect(ctx.globalAlpha).toBe(0.5);
});

describe("barFromFabricGroup", () => {
  const rects = [
    { type: "Rect", width: 200, height: 50, fill: "#111111", opacity: 1 },
    { type: "Rect", width: 150, height: 50, fill: "#222222", opacity: 0.5 },
  ];
  const group = { left: 10, top: 20, width: 201, height: 51, objects: rects };

  it("drops the extra stroke pixel of an unscaled bar", () => {
    expect(barFromFabricGroup(group)).toEqual({
      ...newBar(10, 20),
      solidColor: "#111111",
      barColor: "#222222",
      barOpacity: 0.5,
    });
  });

  it("applies the scale and a center origin", () => {
    const scaled = {
      ...group,
      scaleX: 300 / 201,
      originX: "center",
      originY: "center",
    };
    const bar = barFromFabricGroup(scaled)!;
    expect(bar.w).toBeCloseTo(300);
    expect([bar.x, bar.y]).toEqual([-140, -5]);
  });

  it("rejects anything else", () => {
    expect(barFromFabricGroup({ objects: [] })).toBeNull();
  });
});

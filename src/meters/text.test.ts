import { describe, expect, it } from "vitest";
import { bounds, turnAroundMiddle } from "./frame";
import { drawText, newText, textFrame } from "./text";

// Like a real canvas, the ascent depends on the current baseline.
function fakeContext(textBaseline: CanvasTextBaseline) {
  const drawn: { y: number; baseline: CanvasTextBaseline }[] = [];
  const ctx = {
    textBaseline,
    measureText(text: string) {
      const middle = this.textBaseline === "middle";
      return {
        width: text.length * 10,
        fontBoundingBoxAscent: middle ? 13 : 20,
        fontBoundingBoxDescent: middle ? 12 : 5,
      };
    },
    fillText(_text: string, _x: number, y: number) {
      drawn.push({ y, baseline: this.textBaseline });
    },
    translate() {},
    rotate() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn };
}

describe("drawText", () => {
  it("puts lines at the font's ascent, whatever baseline was set before", () => {
    const { ctx, drawn } = fakeContext("middle");
    drawText(ctx, newText(0, 0, "one\ntwo", "Arial"));
    expect(drawn).toEqual([
      { y: 20, baseline: "alphabetic" },
      { y: 45, baseline: "alphabetic" },
    ]);
  });
});

describe("alignment", () => {
  // 50 x 25 with the fake font.
  const text = { ...newText(100, 10, "hello", "Arial") };
  const { ctx } = fakeContext("alphabetic");

  it("puts X at the left, middle or right of the text", () => {
    const left = (align: "left" | "center" | "right") =>
      textFrame(ctx, { ...text, align }).x;
    expect([left("left"), left("center"), left("right")]).toEqual([
      100, 75, 50,
    ]);
  });

  it("turning moves X/Y, not the frame's corner, and keeps the middle", () => {
    for (const align of ["center", "right"] as const) {
      const before = { ...text, align };
      const frame = textFrame(ctx, before);
      const after = { ...before, ...turnAroundMiddle(frame, 90, before) };
      const [a, b] = [bounds(frame), bounds(textFrame(ctx, after))];
      expect(b.x + b.w / 2).toBeCloseTo(a.x + a.w / 2, 0);
      expect(b.y + b.h / 2).toBeCloseTo(a.y + a.h / 2);
    }
  });
});

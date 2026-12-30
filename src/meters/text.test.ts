import { describe, expect, it } from "vitest";
import { drawText, newText } from "./text";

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

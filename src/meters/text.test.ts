import { describe, expect, it } from "vitest";
import { bounds, turnAroundMiddle } from "./frame";
import { drawText, newText, textFrame } from "./text";

// Like a real canvas, the ascent depends on the current baseline and is rounded
// to whole pixels. JetBrains Mono's measurements: 1.02 and 0.3 of the size.
function fakeContext(textBaseline: CanvasTextBaseline) {
  const drawn: { y: number; baseline: CanvasTextBaseline }[] = [];
  const ctx = {
    textBaseline,
    font: "",
    measureText(text: string) {
      const size = parseFloat(this.font);
      const middle = this.textBaseline === "middle";
      return {
        width: text.length * 10,
        fontBoundingBoxAscent: Math.round(size * (middle ? 0.66 : 1.02)),
        fontBoundingBoxDescent: Math.round(size * (middle ? 0.66 : 0.3)),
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
      { y: 24, baseline: "alphabetic" },
      { y: 56, baseline: "alphabetic" },
    ]);
  });

  // Measured in a screenshot of Rainmeter 4.5.28: ten lines of JetBrains Mono,
  // 17px (FontSize=12.75), at Y=60.
  it("puts the lines of a long text where Rainmeter does", () => {
    const { ctx, drawn } = fakeContext("alphabetic");
    const text = Array(10).fill("Line").join("\n");
    drawText(ctx, { ...newText(0, 60, text, "Arial"), fontSize: 17 });
    expect(drawn.map(({ y }) => 60 + y)).toEqual([
      77, 100, 122, 145, 167, 190, 212, 234, 257, 279,
    ]);
  });

  it("doesn't round the lines of turned text", () => {
    const { ctx, drawn } = fakeContext("alphabetic");
    drawText(ctx, { ...newText(0, 0, "one", "Arial"), angle: 30 });
    expect(drawn[0].y).toBeCloseTo(24.48);
  });
});

describe("alignment", () => {
  // 50 x 32 with the fake font.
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

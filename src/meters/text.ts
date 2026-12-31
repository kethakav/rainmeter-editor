// Text layers: Rainmeter's String meter.
import { cssColor } from "./color";
import { Frame, framePoint, turnAroundMiddle } from "./frame";

export type TextAlign = "left" | "center" | "right";

export interface TextMeter {
  type: "text";
  /**
   * Top of the text, at its left, middle or right depending on `align`, relative
   * to the skin. Also the point the text turns around.
   */
  x: number;
  y: number;
  /** Lines are separated by "\n". */
  text: string;
  /** Which part of the text stays at `x` when its length changes. */
  align: TextAlign;
  /** Full font name, e.g. "JetBrains Mono Bold". */
  font: string;
  /** In pixels. Rainmeter's FontSize is in points: 1pt = 4/3px. */
  fontSize: number;
  color: string;
  opacity: number;
  /** Clockwise, in degrees. */
  angle: number;
}

export const newText = (
  x: number,
  y: number,
  text: string,
  font: string,
): TextMeter => ({
  type: "text",
  x: Math.round(x),
  y: Math.round(y),
  text,
  align: "left",
  font,
  fontSize: 24,
  color: "#000000",
  opacity: 1,
  angle: 0,
});

type TextContext = Pick<
  CanvasRenderingContext2D,
  "font" | "textBaseline" | "textRendering" | "measureText"
>;

/** Missing fonts fall back to Arial, Rainmeter's default. */
export const cssFont = (m: Pick<TextMeter, "font" | "fontSize">) =>
  `${m.fontSize}px "${m.font.replace(/["\\]/g, "\\$&")}", Arial, sans-serif`;

// Chrome rounds a font's ascent and descent to whole pixels, Rainmeter doesn't.
// Measured this large, the rounding no longer matters.
const MEASURING_SIZE = 1000;

/** Line positions by the font's own measurements, as Rainmeter lays text out. */
export function layoutText(ctx: TextContext, m: TextMeter) {
  // The ascent is measured from the baseline set here, whatever was drawn before.
  ctx.textBaseline = "alphabetic";
  ctx.font = cssFont({ font: m.font, fontSize: MEASURING_SIZE });
  const box = ctx.measureText("x");
  const ascent = (box.fontBoundingBoxAscent * m.fontSize) / MEASURING_SIZE;
  const descent = (box.fontBoundingBoxDescent * m.fontSize) / MEASURING_SIZE;
  ctx.font = cssFont(m);
  ctx.textRendering = "geometricPrecision"; // Don't round letter widths.
  const lines = m.text.split("\n");
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width));
  return {
    lines,
    ascent,
    lineHeight: ascent + descent,
    w: Math.ceil(width),
    h: Math.ceil((ascent + descent) * lines.length),
  };
}

/** How far along the text's width `x` is, from 0 to 1. */
export const alignFraction = (align: TextAlign) =>
  ({ left: 0, center: 0.5, right: 1 })[align];

export function textFrame(ctx: TextContext, m: TextMeter): Frame {
  const { w, h } = layoutText(ctx, m);
  const before = w * alignFraction(m.align);
  // Rainmeter puts the left edge on a whole pixel.
  const x = m.x - Math.floor(before);
  const anchor = { x: x + before, y: m.y };
  return { x, y: m.y, w, h, angle: m.angle, anchor };
}

let measuring: CanvasRenderingContext2D | undefined;

/** The frame, for the properties panel (which has no canvas). */
function measuredFrame(m: TextMeter): Frame {
  measuring ??= document.createElement("canvas").getContext("2d")!;
  return textFrame(measuring, m);
}

/** Turn text around its middle. */
export const turnText = (m: TextMeter, angle: number) =>
  turnAroundMiddle(measuredFrame(m), angle, m);

/** Change the alignment and leave the text where it is, by moving X/Y. */
export function alignText(m: TextMeter, align: TextAlign) {
  if (align === m.align) return {};
  const { x, y } = framePoint(measuredFrame(m), alignFraction(align), 0);
  return { align, x: Math.round(x), y: Math.round(y) };
}

export function drawText(ctx: CanvasRenderingContext2D, m: TextMeter) {
  const { lines, ascent, lineHeight } = layoutText(ctx, m);
  const { anchor } = textFrame(ctx, m);
  ctx.translate(anchor.x, anchor.y);
  ctx.rotate((m.angle * Math.PI) / 180);
  ctx.textAlign = m.align;
  ctx.fillStyle = cssColor(m.color, m.opacity);
  lines.forEach((line, i) => {
    const baseline = ascent + i * lineHeight;
    // Rainmeter puts the baselines of upright text on whole pixels.
    const y = m.angle % 360 === 0 ? Math.round(baseline) : baseline;
    ctx.fillText(line, 0, y);
  });
}

// Text layers: Rainmeter's String meter.
import { cssColor } from "./color";
import { Frame, turnAroundMiddle } from "./frame";

export interface TextMeter {
  type: "text";
  /** Top-left corner, relative to the skin; also the point the text turns around. */
  x: number;
  y: number;
  /** Lines are separated by "\n". */
  text: string;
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

/** Line positions by the font's own measurements, as Rainmeter lays text out. */
export function layoutText(ctx: TextContext, m: TextMeter) {
  ctx.font = cssFont(m);
  // The ascent is measured from the baseline set here, whatever was drawn before.
  ctx.textBaseline = "alphabetic";
  ctx.textRendering = "geometricPrecision"; // Don't round letter widths.
  const lines = m.text.split("\n");
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
    ctx.measureText("x");
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width));
  return {
    lines,
    ascent,
    lineHeight: ascent + descent,
    w: Math.ceil(width),
    h: Math.ceil((ascent + descent) * lines.length),
  };
}

export function textFrame(ctx: TextContext, m: TextMeter): Frame {
  const { w, h } = layoutText(ctx, m);
  return { x: m.x, y: m.y, w, h, angle: m.angle, anchor: { x: m.x, y: m.y } };
}

let measuring: CanvasRenderingContext2D | undefined;

/** Turn text around its middle, for the properties panel (which has no canvas). */
export function turnText(m: TextMeter, angle: number) {
  measuring ??= document.createElement("canvas").getContext("2d")!;
  return turnAroundMiddle(textFrame(measuring, m), angle);
}

export function drawText(ctx: CanvasRenderingContext2D, m: TextMeter) {
  const { lines, ascent, lineHeight } = layoutText(ctx, m);
  ctx.translate(m.x, m.y);
  ctx.rotate((m.angle * Math.PI) / 180);
  ctx.textAlign = "left";
  ctx.fillStyle = cssColor(m.color, m.opacity);
  lines.forEach((line, i) => ctx.fillText(line, 0, ascent + i * lineHeight));
}

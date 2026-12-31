// Every layer's own data, shaped like Rainmeter's meters, and how to draw it.
// Nothing here touches the page: contexts and images are passed in.
import { BarMeter, drawBar, newBar } from "./bar";
import { centeredFrame, Frame } from "./frame";
import { drawImage, ImageMeter, newImage } from "./image";
import { drawRotator, newRotator, RotatorMeter, rotatorFrame } from "./rotator";
import { drawShape, newShape, ShapeMeter } from "./shape";
import { drawText, newText, textFrame, TextMeter } from "./text";

export type Meter =
  BarMeter | ImageMeter | RotatorMeter | ShapeMeter | TextMeter;

const NO_SIZE = { width: 0, height: 0 };

/** One of each. Missing fields of saved meters are filled in from these. */
const EXAMPLES: { [T in Meter["type"]]: Extract<Meter, { type: T }> } = {
  bar: newBar(0, 0),
  image: newImage({ x: 0, y: 0 }, NO_SIZE),
  rotator: newRotator({ x: 0, y: 0 }, NO_SIZE),
  shape: newShape("rect", { x: 0, y: 0 }),
  text: newText(0, 0, "", "Arial"),
};

const CHOICES: Record<string, readonly unknown[]> = {
  align: ["left", "center", "right"],
  orientation: ["horizontal", "vertical"],
  shape: ["rect", "circle", "triangle", "line"],
};

/**
 * Check a saved meter. Fields that a later version added may be missing and get
 * their default; `x` and `y` must be there. Null if it isn't a valid meter.
 */
export function readMeter(value: unknown): Meter | null {
  if (typeof value !== "object" || value === null) return null;
  const saved = value as Record<string, unknown>;
  if (!Object.keys(EXAMPLES).includes(String(saved.type))) return null;
  if (typeof saved.x !== "number" || typeof saved.y !== "number") return null;
  const example = EXAMPLES[saved.type as Meter["type"]];
  const meter: Record<string, unknown> = {};
  for (const [key, fallback] of Object.entries(example)) {
    const field = saved[key] ?? fallback;
    if (typeof field !== typeof fallback) return null;
    if (typeof field === "number" && !Number.isFinite(field)) return null;
    if (CHOICES[key] && !CHOICES[key].includes(field)) return null;
    meter[key] = field;
  }
  return meter as unknown as Meter;
}

/** `ctx` is only used to measure text. */
export function meterFrame(ctx: CanvasRenderingContext2D, meter: Meter): Frame {
  switch (meter.type) {
    case "text":
      return textFrame(ctx, meter);
    case "rotator":
      return rotatorFrame(meter);
    case "bar":
      return centeredFrame({ ...meter, angle: 0 });
    default:
      return centeredFrame(meter);
  }
}

/** Draw in skin coordinates. Pictures that aren't loaded yet are skipped. */
export function drawMeter(
  ctx: CanvasRenderingContext2D,
  meter: Meter,
  image?: CanvasImageSource,
) {
  ctx.save();
  if (meter.type === "bar") {
    ctx.translate(meter.x, meter.y);
    drawBar(ctx, meter);
  } else if (meter.type === "text") drawText(ctx, meter);
  else if (meter.type === "shape") drawShape(ctx, meter);
  else if (image && meter.type === "image") drawImage(ctx, meter, image);
  else if (image && meter.type === "rotator") drawRotator(ctx, meter, image);
  ctx.restore();
}

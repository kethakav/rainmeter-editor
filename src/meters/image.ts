// Image layers: Rainmeter's Image meter.
import { boxCenter } from "./frame";

export interface ImageMeter {
  type: "image";
  /** Top-left corner before turning, relative to the skin. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Clockwise around the middle, in degrees. */
  angle: number;
}

export const newImage = (
  center: { x: number; y: number },
  size: { width: number; height: number },
): ImageMeter => ({
  type: "image",
  x: Math.round(center.x - size.width / 2),
  y: Math.round(center.y - size.height / 2),
  w: size.width,
  h: size.height,
  angle: 0,
});

export function drawImage(
  ctx: CanvasRenderingContext2D,
  meter: ImageMeter,
  image: CanvasImageSource,
) {
  const { x, y } = boxCenter(meter);
  ctx.translate(x, y);
  ctx.rotate((meter.angle * Math.PI) / 180);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, -meter.w / 2, -meter.h / 2, meter.w, meter.h);
}

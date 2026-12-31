// Image layers: Rainmeter's Image meter.
import { boxCenter, framePoint, centeredFrame, Point, rotate } from "./frame";
import { tintImage } from "./tint";

export interface ImageMeter {
  type: "image";
  /** Top-left corner before turning, relative to the skin. */
  x: number;
  y: number;
  /** Size of what is shown: the cropped part, if there is a crop. */
  w: number;
  h: number;
  /** Clockwise around the middle, in degrees. */
  angle: number;
  /** The part of the picture to show, in its own pixels. No crop if the width is 0. */
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  /** The picture's colors are multiplied by this one; white leaves them. */
  tintColor: string;
  opacity: number;
  /** Take the color out, before tinting. */
  greyscale: boolean;
}

export interface Size {
  width: number;
  height: number;
}

/** Edges of a crop, in the picture's pixels. */
export interface CropEdges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const NO_CROP = { cropX: 0, cropY: 0, cropW: 0, cropH: 0 };

export const newImage = (center: Point, size: Size): ImageMeter => ({
  type: "image",
  x: Math.round(center.x - size.width / 2),
  y: Math.round(center.y - size.height / 2),
  w: size.width,
  h: size.height,
  angle: 0,
  ...NO_CROP,
  tintColor: "#ffffff",
  opacity: 1,
  greyscale: false,
});

export const isCropped = (m: ImageMeter) => m.cropW > 0 && m.cropH > 0;

/** What is shown of a picture of the given size. */
export const cropEdges = (m: ImageMeter, picture: Size): CropEdges =>
  isCropped(m)
    ? {
        left: m.cropX,
        top: m.cropY,
        right: m.cropX + m.cropW,
        bottom: m.cropY + m.cropH,
      }
    : { left: 0, top: 0, right: picture.width, bottom: picture.height };

/** Size of the shown part, in the picture's pixels. */
export const shownSize = (m: ImageMeter, picture: Size): Size =>
  isCropped(m) ? { width: m.cropW, height: m.cropH } : picture;

/** How large the picture's pixels are shown. */
const pixelScale = (m: ImageMeter, picture: Size) => {
  const { width, height } = shownSize(m, picture);
  return { x: m.w / (width || 1), y: m.h / (height || 1) };
};

/**
 * Change the crop. The picture keeps its scale, and what stays visible stays
 * where it is. Edges are cut to whole pixels inside the picture.
 */
export function setCrop(m: ImageMeter, picture: Size, edges: CropEdges) {
  const limit = (v: number, min: number, max: number) =>
    Math.min(Math.max(Math.round(v), min), max);
  const left = limit(edges.left, 0, picture.width - 1);
  const top = limit(edges.top, 0, picture.height - 1);
  const right = limit(edges.right, left + 1, picture.width);
  const bottom = limit(edges.bottom, top + 1, picture.height);

  const old = cropEdges(m, picture);
  const scale = pixelScale(m, picture);
  const w = Math.max(1, Math.round((right - left) * scale.x));
  const h = Math.max(1, Math.round((bottom - top) * scale.y));
  // How far the middle moves, along the turned sides.
  const shift = rotate(
    {
      x: ((left + right - old.left - old.right) / 2) * scale.x,
      y: ((top + bottom - old.top - old.bottom) / 2) * scale.y,
    },
    m.angle,
    { x: 0, y: 0 },
  );
  const c = boxCenter(m);
  const isWhole =
    right - left === picture.width && bottom - top === picture.height;
  return {
    x: Math.round(c.x + shift.x - w / 2),
    y: Math.round(c.y + shift.y - h / 2),
    w,
    h,
    ...(isWhole
      ? NO_CROP
      : { cropX: left, cropY: top, cropW: right - left, cropH: bottom - top }),
  };
}

/**
 * Drag a side or corner of the crop (`fx`/`fy` as for size handles), or with
 * null the picture behind it.
 */
export function dragCrop(
  m: ImageMeter,
  picture: Size,
  handle: { fx: number; fy: number } | null,
  by: Point,
) {
  const scale = pixelScale(m, picture);
  const local = rotate(by, -m.angle, { x: 0, y: 0 });
  const [dx, dy] = [local.x / scale.x, local.y / scale.y];
  const e = cropEdges(m, picture);
  if (!handle) {
    // Stop at the picture's edges, so that the crop keeps its size.
    const clamp = (v: number, min: number, max: number) =>
      Math.round(Math.min(Math.max(v, min), max));
    const x = clamp(-dx, -e.left, picture.width - e.right);
    const y = clamp(-dy, -e.top, picture.height - e.bottom);
    return { cropX: m.cropX + x, cropY: m.cropY + y };
  }
  const { fx, fy } = handle;
  // A side can't be dragged past the opposite one.
  return setCrop(m, picture, {
    left: fx === 0 ? Math.min(e.left + dx, e.right - 1) : e.left,
    right: fx === 1 ? Math.max(e.right + dx, e.left + 1) : e.right,
    top: fy === 0 ? Math.min(e.top + dy, e.bottom - 1) : e.top,
    bottom: fy === 1 ? Math.max(e.bottom + dy, e.top + 1) : e.bottom,
  });
}

/** Turn the context so that the box's top-left corner is at (0, 0). */
function enterBox(ctx: CanvasRenderingContext2D, m: ImageMeter) {
  const corner = framePoint(centeredFrame(m), 0, 0);
  ctx.translate(corner.x, corner.y);
  ctx.rotate((m.angle * Math.PI) / 180);
  ctx.imageSmoothingQuality = "high";
}

export function drawImage(
  ctx: CanvasRenderingContext2D,
  m: ImageMeter,
  image: HTMLImageElement,
) {
  enterBox(ctx, m);
  ctx.globalAlpha *= m.opacity;
  const picture = { width: image.naturalWidth, height: image.naturalHeight };
  const { width, height } = shownSize(m, picture);
  const { left, top } = cropEdges(m, picture);
  const source = tintImage(image, m.tintColor, m.greyscale);
  ctx.drawImage(source, left, top, width, height, 0, 0, m.w, m.h);
}

/** The whole picture, faintly, where it lies behind its crop. */
export function drawUncropped(
  ctx: CanvasRenderingContext2D,
  m: ImageMeter,
  image: HTMLImageElement,
) {
  const picture = { width: image.naturalWidth, height: image.naturalHeight };
  const scale = pixelScale(m, picture);
  const { left, top } = cropEdges(m, picture);
  ctx.save();
  enterBox(ctx, m);
  ctx.globalAlpha = 0.3;
  ctx.drawImage(
    image,
    -left * scale.x,
    -top * scale.y,
    picture.width * scale.x,
    picture.height * scale.y,
  );
  ctx.restore();
}

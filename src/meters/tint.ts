// Recoloring pictures, as Rainmeter's Greyscale and ImageTint do.
import { channels } from "./color";

/** Change RGBA pixels in place: greyscale first, then multiply by the tint. */
export function tintPixels(
  data: Uint8ClampedArray,
  tint: string,
  greyscale: boolean,
) {
  const [r, g, b] = channels(tint).map((c) => c / 255);
  for (let i = 0; i < data.length; i += 4) {
    if (greyscale) {
      const grey = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = data[i + 1] = data[i + 2] = grey;
    }
    data[i] *= r;
    data[i + 1] *= g;
    data[i + 2] *= b;
  }
}

/** The last recolored version of each picture: the canvas redraws often. */
const cache = new WeakMap<
  HTMLImageElement,
  { key: string; canvas: HTMLCanvasElement }
>();

/** The picture with its colors changed; the picture itself if nothing changes. */
export function tintImage(
  image: HTMLImageElement,
  tint: string,
  greyscale: boolean,
): CanvasImageSource {
  if (!greyscale && tint.toLowerCase() === "#ffffff") return image;
  const key = `${tint} ${greyscale}`;
  const known = cache.get(image);
  if (known?.key === key) return known.canvas;
  const canvas = known?.canvas ?? document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  tintPixels(pixels.data, tint, greyscale);
  ctx.putImageData(pixels, 0, 0);
  cache.set(image, { key, canvas });
  return canvas;
}

// Images used in the browser version. A layer's `imageSrc` is a key into this
// store, so project snapshots (undo, autosave) only repeat a short key and the
// image data exists once in memory.
import { fileNameOf } from "@/services/fileName";

interface StoredImage {
  bytes: Uint8Array<ArrayBuffer>;
  url: string;
}

const images = new Map<string, StoredImage>();
const KEY_PREFIX = "image:";

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((byte, i) => byte === b[i]);

/** Put an image back under the key it had (opened project, autosave). */
export function restoreImage(key: string, bytes: Uint8Array<ArrayBuffer>) {
  const existing = images.get(key);
  if (existing && sameBytes(existing.bytes, bytes)) return;
  if (existing) URL.revokeObjectURL(existing.url);
  const url = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
  images.set(key, { bytes, url });
}

/** Store PNG data and return its key. The same image is stored once. */
export function addImage(bytes: Uint8Array<ArrayBuffer>): string {
  for (const [key, image] of images) {
    if (sameBytes(image.bytes, bytes)) return key;
  }
  const random = Math.random().toString(36).slice(2, 10);
  const key = `${KEY_PREFIX}${Date.now().toString(36)}-${random}`;
  restoreImage(key, bytes);
  return key;
}

export const getImageBytes = (key: string) => images.get(key)?.bytes;

/** URL of a stored image, or of a labelled stand-in if it isn't here. */
export function imageUrl(
  key: string,
  size = { width: 160, height: 120 },
): string {
  return images.get(key)?.url ?? missingImageUrl(key, size);
}

function missingImageUrl(
  source: string,
  size: { width: number; height: number },
): string {
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(Math.max(1, Math.round(size.width) || 160), 4096);
  canvas.height = Math.min(Math.max(1, Math.round(size.height) || 120), 4096);
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  ctx.fillStyle = "#f3d9dd";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#c2334d";
  ctx.lineWidth = Math.max(1, Math.min(width, height) / 40);
  ctx.setLineDash([ctx.lineWidth * 4, ctx.lineWidth * 3]);
  ctx.strokeRect(0, 0, width, height);
  ctx.fillStyle = "#8a1f34";
  ctx.font = `${Math.max(8, Math.min(width / 12, height / 5))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("Missing image", width / 2, height / 2, width * 0.9);
  ctx.fillText(
    source.startsWith(KEY_PREFIX) ? "" : fileNameOf(source),
    width / 2,
    height * 0.72,
    width * 0.9,
  );
  return canvas.toDataURL();
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Longest side of images converted to PNG; photos would get huge otherwise. */
const MAX_CONVERTED_SIZE = 2560;

/**
 * Read an image file as PNG, which is what skins are exported with. PNGs are
 * kept as they are; other formats are converted.
 */
export async function readAsPng(file: File): Promise<Uint8Array<ArrayBuffer>> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`"${file.name}" isn't an image this browser can read.`);
  }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (PNG_SIGNATURE.every((byte, i) => bytes[i] === byte)) return bytes;

    const { width, height } = bitmap;
    const scale = Math.min(1, MAX_CONVERTED_SIZE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error(`Could not convert "${file.name}" to PNG.`);
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    bitmap.close();
  }
}

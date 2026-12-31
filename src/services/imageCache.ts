// Loaded pictures of image and rotator layers, by image source.
import { platform } from "@/platform";

const loaded = new Map<string, { url: string; image: HTMLImageElement }>();

/** The picture if it is loaded. */
export const getImage = (source: string) => loaded.get(source)?.image;

export const naturalSize = (image: HTMLImageElement) => ({
  width: image.naturalWidth,
  height: image.naturalHeight,
});

/**
 * Load a picture so it can be drawn. `size` is for the stand-in the browser
 * version shows for missing ones.
 */
export async function loadImage(
  source: string,
  size?: { width: number; height: number },
): Promise<HTMLImageElement> {
  const url = platform.imageUrl(source, size);
  const known = loaded.get(source);
  if (known?.url === url) return known.image;
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
  loaded.set(source, { url, image });
  return image;
}

import { copyFile, exists, readFile } from "@tauri-apps/plugin-fs";

async function isSameFile(a: string, b: string) {
  if (!(await exists(b))) return false;
  const [x, y] = await Promise.all([readFile(a), readFile(b)]);
  return x.length === y.length && x.every((byte, i) => byte === y[i]);
}

/**
 * Copy a font into a skin. While Rainmeter has the skin loaded, Windows doesn't
 * let anyone replace its fonts, so one that is already there is left alone.
 */
export async function copyFont(from: string, to: string, name: string) {
  if (await isSameFile(from, to)) return;
  try {
    await copyFile(from, to);
  } catch (error) {
    if (!(await exists(to))) throw error;
    throw new Error(
      `The skin has another version of the font ${name}, which can't be replaced while Rainmeter is using it. Unload the skin in Rainmeter and export again. (${error})`,
    );
  }
}

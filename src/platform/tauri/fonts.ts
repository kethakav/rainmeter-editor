// Font files in the Windows app: imported ones live in the app's local data
// folder, built-in ones in the installed resources.
import { convertFileSrc } from "@tauri-apps/api/core";
import {
  appLocalDataDir,
  basename,
  join,
  resourceDir,
} from "@tauri-apps/api/path";
import { open } from "@tauri-apps/plugin-dialog";
import { copyFile, mkdir, readDir, readFile } from "@tauri-apps/plugin-fs";
import {
  FontMetadata,
  isFontFile,
  parseFontMetadata,
} from "@/services/fontMetadata";
import type { FontInfo } from "../types";

const ensureLocalFontDirectory = async () => {
  const fontPath = await join(await appLocalDataDir(), "fonts");
  await mkdir(fontPath, { recursive: true });
  return fontPath;
};

const readFontMetadata = async (path: string): Promise<FontMetadata | null> => {
  try {
    return parseFontMetadata(await readFile(path));
  } catch (error) {
    console.error("Error reading font file:", error);
    return null;
  }
};

const scanFolder = async (fontPath: string): Promise<FontInfo[]> => {
  try {
    const entries = await readDir(fontPath);
    return await Promise.all(
      entries
        .filter((entry) => entry.name && isFontFile(entry.name))
        .map(async (entry) => {
          const path = await join(fontPath, entry.name);
          const metadata = await readFontMetadata(path);
          return {
            name: metadata?.name || "",
            familyName: metadata?.familyName || "",
            subfamily: metadata?.subfamily || "",
            src: entry.name,
            path,
          };
        }),
    );
  } catch (error) {
    console.warn(`Could not scan font directory ${fontPath}:`, error);
    return [];
  }
};

export async function listFonts(): Promise<FontInfo[]> {
  const localFontPath = await ensureLocalFontDirectory();
  const bundledFontPath = await join(
    await resourceDir(),
    "_up_",
    "public",
    "fonts",
  );
  const folders = [localFontPath, bundledFontPath];
  return (await Promise.all(folders.map(scanFolder))).flat();
}

export const fontSource = async (font: FontInfo) =>
  `url("${convertFileSrc(font.path)}")`;

export async function importFonts(): Promise<string[]> {
  const selected = await open({
    multiple: true,
    directory: false,
    filters: [{ name: "Fonts", extensions: ["ttf", "otf"] }],
  });
  if (!selected) return [];

  const fontPath = await ensureLocalFontDirectory();
  return Promise.all(
    selected.map(async (path) => {
      const fontName = await basename(path);
      if (!fontName)
        throw new Error(`Could not determine the filename for ${path}`);

      const newPath = await join(fontPath, fontName);
      await copyFile(path, newPath);
      return newPath;
    }),
  );
}

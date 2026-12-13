// ExportToINI.ts
// Filesystem side of skin export; INI generation lives in SkinIniBuilder.ts.
import { copyFile } from "@tauri-apps/plugin-fs";
import { layerManager } from "./LayerManager";
import { ask, open } from "@tauri-apps/plugin-dialog";
import { mkdir, writeFile, exists } from "@tauri-apps/plugin-fs";
import { localFontManager } from "./LocalFontManager";
import { buildSkinIni, SkinMetadata } from "./SkinIniBuilder";

// Add a function to check if the font file exists in the public/fonts directory
async function fontExistsInPublic(fontName: string): Promise<boolean> {
  const fontPath = localFontManager
    .getCachedFonts()
    .find((font) => font.src === fontName)?.path;
  if (!fontPath) return false;
  return await exists(fontPath);
}

export const exportSkin = async (
  resourcePath: string,
  metadata: SkinMetadata,
  allowScrollResize: boolean,
) => {
  await localFontManager.scanLocalFonts();
  const { ini, fontsToCopy, imagesToCopy } = buildSkinIni(
    layerManager.getLayers(),
    layerManager.getSkinBackground(),
    localFontManager.getCachedFonts(),
    metadata,
    allowScrollResize,
  );

  // Check and copy the fonts
  for (const font of fontsToCopy) {
    const fontExists = await fontExistsInPublic(font);
    if (fontExists) {
      const sourcePath = localFontManager
        .getCachedFonts()
        .find((cachedFont) => cachedFont.src === font)?.path;
      if (!sourcePath) continue;
      const destinationPath = `${resourcePath}/Fonts/${font}`;
      await copyFile(sourcePath, destinationPath);
    }
  }

  // Copy the images (awaited, so a failed copy fails the export)
  for (const [index, image] of imagesToCopy.entries()) {
    await copyFile(image, `${resourcePath}/Images/${index}.png`);
  }

  return ini;
};

export type ExportResult =
  { status: "exported"; path: string } | { status: "cancelled" };

// Characters Windows doesn't allow in folder names.
const INVALID_NAME_CHARS = /[<>:"/\\|?*]/g;

export const skinFolderName = (name: string) =>
  name.trim().replace(INVALID_NAME_CHARS, "_") || "rmEditorSkin";

/**
 * Ask for a parent folder and export the skin into `<parent>/<skin name>`.
 * If that folder exists, ask before writing into it. Throws on I/O errors.
 */
export const exportSkinToFolder = async (
  metadata: SkinMetadata,
  allowScrollResize: boolean,
): Promise<ExportResult> => {
  const parent = await open({
    title: "Choose where to create the skin folder",
    directory: true,
  });
  if (typeof parent !== "string") return { status: "cancelled" };

  const folderName = skinFolderName(metadata.name);
  const skinPath = `${parent}/${folderName}`;

  if (await exists(skinPath)) {
    const replace = await ask(
      `A folder named "${folderName}" already exists there. Replace its skin.ini and copy the fonts and images into it?`,
      {
        title: "Skin folder already exists",
        kind: "warning",
        okLabel: "Replace",
        cancelLabel: "Cancel",
      },
    );
    if (!replace) return { status: "cancelled" };
  }

  const resourcesPath = `${skinPath}/@Resources`;
  await mkdir(`${resourcesPath}/Fonts`, { recursive: true });
  await mkdir(`${resourcesPath}/Images`, { recursive: true });

  const ini = await exportSkin(resourcesPath, metadata, allowScrollResize);
  await writeFile(`${skinPath}/skin.ini`, new TextEncoder().encode(ini));

  return { status: "exported", path: skinPath };
};

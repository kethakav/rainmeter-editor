// ExportToINI.ts
// Filesystem side of skin export; INI generation lives in SkinIniBuilder.ts.
import { copyFile } from "@tauri-apps/plugin-fs";
import { layerManager } from "./LayerManager";
import { open } from "@tauri-apps/plugin-dialog";
import { mkdir, writeFile, exists } from "@tauri-apps/plugin-fs";
import { localFontManager } from "./LocalFontManager";
import { buildSkinIni, SkinMetadata } from "./SkinIniBuilder";

// Add a function to check if the font file exists in the public/fonts directory
async function fontExistsInPublic(fontName: string): Promise<boolean> {
  console.log("Font name", fontName);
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
    console.log(font);
    const fontExists = await fontExistsInPublic(font);
    if (fontExists) {
      console.log;
      const sourcePath = localFontManager
        .getCachedFonts()
        .find((cachedFont) => cachedFont.src === font)?.path;
      if (!sourcePath) continue;
      const destinationPath = `${resourcePath}/Fonts/${font}`;
      await copyFile(sourcePath, destinationPath);
    }
  }

  // Check and copy the images
  imagesToCopy.forEach(async (image, index) => {
    console.log(image);
    // const imageExists = await imageExistsInPublic(image);
    const sourcePath = image;
    const destinationPath = `${resourcePath}/Images/${index.toString() + ".png"}`;
    await copyFile(sourcePath, destinationPath);
  });

  return ini;
};

export const handleCreateDirectory = async (
  metadata: {
    name: string;
    author: string;
    version: string;
    description: string;
  },
  allowScrollResize: boolean,
): Promise<boolean> => {
  // Open dialog for the user to select a directory

  const selectedDirectory = await open({
    title: "Select a Directory",
    directory: true,
  });

  let newDirectoryName = "rmEditorSkin";

  if (selectedDirectory) {
    // Specify the new directory name
    if (metadata.name !== "") {
      newDirectoryName = metadata.name;
    }
    const newDirectoryPath = `${selectedDirectory}/${newDirectoryName}`;

    const resDirectory = "@Resources";
    const ResDirectoryPath = `${newDirectoryPath}/${resDirectory}`;
    const FontDirectoryPath = `${newDirectoryPath}/${resDirectory}/Fonts`;
    const ImageDirectoryPath = `${newDirectoryPath}/${resDirectory}/Images`;

    // Create the new directory
    try {
      await mkdir(newDirectoryPath);
      await mkdir(ResDirectoryPath);
      await mkdir(FontDirectoryPath);
      await mkdir(ImageDirectoryPath);

      const iniContent = await exportSkin(
        ResDirectoryPath,
        metadata,
        allowScrollResize,
      );

      // await copyFile(await resourceDir() + "/_up_/public/fonts/Tuesday Night.otf", `${FontDirectoryPath}/Tuesday Night.otf`);

      // Create the sample .txt file in the new directory
      const sampleFilePath = `${newDirectoryPath}/skin.ini`; // Specify the file path
      const sampleContent = iniContent; // Content for the sample file

      // Convert string to Uint8Array
      const encoder = new TextEncoder();
      const encodedContent = encoder.encode(sampleContent);

      await writeFile(sampleFilePath, encodedContent);

      return true;
    } catch (error) {
      console.error("Failed to create directory or file:", error);
      return false;
    }
  }

  return false;
};
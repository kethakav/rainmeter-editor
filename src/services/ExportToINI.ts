// ExportToINI.ts
// Skin export: generates the INI (SkinIniBuilder.ts) and hands it to the
// platform, which writes a folder (Windows app) or a download (browser).
import { ExportFormat, ExportResult, platform } from "@/platform";
import { layerManager } from "./LayerManager";
import { localFontManager } from "./LocalFontManager";
import { shownSize } from "@/meters/image";
import { getImage, naturalSize } from "./imageCache";
import { buildSkinIni, ExportLayer, SkinMetadata } from "./SkinIniBuilder";

// Characters Windows doesn't allow in folder names.
const INVALID_NAME_CHARS = /[<>:"/\\|?*]/g;

export const skinFolderName = (name: string) =>
  name.trim().replace(INVALID_NAME_CHARS, "_") || "rmEditorSkin";

/** Image layers whose picture no longer has its own proportions. */
const isStretched = ({ meter, imageSrc }: ExportLayer) => {
  const image = getImage(imageSrc);
  if (meter.type !== "image" || !image) return false;
  // Allow for sizes rounded to whole pixels.
  const { width, height } = shownSize(meter, naturalSize(image));
  const h = (meter.w * height) / width;
  const w = (meter.h * width) / height;
  return Math.abs(h - meter.h) > 1 && Math.abs(w - meter.w) > 1;
};

/** Export the skin the way the user chose. Throws on I/O errors. */
export const exportSkin = (
  metadata: SkinMetadata,
  allowScrollResize: boolean,
  format: ExportFormat,
): Promise<ExportResult> =>
  platform.exportSkin({
    metadata,
    folderName: skinFolderName(metadata.name),
    format,
    build: async () => {
      await localFontManager.scanLocalFonts();
      const fonts = localFontManager.getCachedFonts();
      const skin = buildSkinIni(
        layerManager.getLayers(),
        layerManager.skin,
        fonts,
        metadata,
        allowScrollResize,
        isStretched,
      );
      return { ...skin, fonts };
    },
  });

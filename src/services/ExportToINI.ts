// ExportToINI.ts
// Skin export: generates the INI (SkinIniBuilder.ts) and hands it to the
// platform, which writes a folder (Windows app) or a download (browser).
import { ExportFormat, ExportResult, platform } from "@/platform";
import { layerManager } from "./LayerManager";
import { localFontManager } from "./LocalFontManager";
import { buildSkinIni, SkinMetadata } from "./SkinIniBuilder";

// Characters Windows doesn't allow in folder names.
const INVALID_NAME_CHARS = /[<>:"/\\|?*]/g;

export const skinFolderName = (name: string) =>
  name.trim().replace(INVALID_NAME_CHARS, "_") || "rmEditorSkin";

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
        layerManager.getSkinBackground(),
        fonts,
        metadata,
        allowScrollResize,
      );
      return { ...skin, fonts };
    },
  });

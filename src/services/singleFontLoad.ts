import { layerManager } from "@/services/LayerManager";
import { IText } from "fabric";
import { platform } from "@/platform";
import { localFontManager } from "./LocalFontManager";

// Fonts for new text layers, first available wins. The browser version may be
// published without Abtera (see WEB_FONTS in vite.config.ts).
const DEFAULT_TEXT_FONTS = ["Abtera Bold", "JetBrains Mono Bold"];

export const defaultTextFont = async () => {
  const fonts = await localFontManager.scanLocalFonts();
  return (
    DEFAULT_TEXT_FONTS.find((name) => fonts.some((f) => f.name === name)) ??
    DEFAULT_TEXT_FONTS[0]
  );
};

export const SingleFontLoad = async (fontName: string) => {
  const customFonts = await localFontManager.scanLocalFonts();
  const fontToLoad = customFonts.find((font) => font.name === fontName);

  if (!fontToLoad) {
    console.warn(`Font ${fontName} not found in custom fonts.`);
    return;
  }

  try {
    const fontFace = new FontFace(
      fontToLoad.name,
      await platform.fontSource(fontToLoad),
    );
    document.fonts.add(await fontFace.load());

    const canvas = layerManager.getCanvas();
    if (canvas) {
      canvas.getObjects().forEach((obj) => {
        const txt = obj as IText;
        if (obj.type === "text" && txt.fontFamily === fontToLoad.name) {
          canvas.requestRenderAll();
        }
      });
    }
  } catch (error) {
    console.error(`Error loading font ${fontToLoad.name}:`, error);
  }
};

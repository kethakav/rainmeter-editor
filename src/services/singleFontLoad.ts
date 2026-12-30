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

/** Fonts already added to the page. */
const loadedFonts = new Set<string>();

export const SingleFontLoad = async (fontName: string) => {
  if (loadedFonts.has(fontName)) return;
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

    loadedFonts.add(fontName);
  } catch (error) {
    console.error(`Error loading font ${fontToLoad.name}:`, error);
  }
};

// Fonts available to the editor (built-in and imported), kept in a cache for
// the exporter. Where they come from is up to the platform.
import { FontInfo, platform } from "@/platform";

let cachedFonts: FontInfo[] = [];

export const localFontManager = {
  async scanLocalFonts(): Promise<FontInfo[]> {
    try {
      cachedFonts = await platform.listFonts();
      return cachedFonts;
    } catch (error) {
      console.error("Error scanning local fonts:", error);
      return []; // Return an empty array in case of error
    }
  },

  getCachedFonts() {
    return cachedFonts;
  },
};

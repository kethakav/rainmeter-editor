// Pure font name reading, shared by both platforms and by vite.config.ts,
// which lists the built-in fonts for the browser version at build time.
import FontName from "fontname";

export interface FontMetadata {
  name: string;
  familyName: string;
  subfamily: string;
}

/** Throws if the data is not a readable TTF/OTF font. */
export function parseFontMetadata(data: Uint8Array): FontMetadata {
  const fontMeta = FontName.parse(data)[0];

  const runtimeMetadata = fontMeta as typeof fontMeta & {
    fontFamily?: string;
    fontSubfamily?: string;
  };
  const familyName = runtimeMetadata?.fontFamily || fontMeta?.family;
  const name = fontMeta?.fullName || familyName;
  if (!name || !familyName) {
    throw new Error("Font name metadata is not available.");
  }
  return {
    name,
    familyName,
    subfamily: runtimeMetadata.fontSubfamily || fontMeta.style || "",
  };
}

export const isFontFile = (fileName: string) => /\.(ttf|otf)$/i.test(fileName);

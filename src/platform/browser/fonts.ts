// Fonts in the browser: built-in ones are static files listed at build time
// (vite.config.ts) and downloaded only when used; imported ones are kept in
// browser storage.
import bundledFonts from "virtual:bundled-fonts";
import { toast } from "@/hooks/use-toast";
import { isFontFile, parseFontMetadata } from "@/services/fontMetadata";
import type { FontInfo } from "../types";
import { requestResult, transact } from "./db";
import { pickFiles, readBytes } from "./files";

const PATH_PREFIX = "imported:";

interface ImportedFont {
  info: FontInfo;
  bytes: Uint8Array<ArrayBuffer>;
}

/** Imported fonts by path. Loaded from storage once. */
let imported: Promise<Map<string, ImportedFont>> | undefined;

const getImported = () => {
  imported ??= transact(["fonts"], "readonly", (store) =>
    requestResult<ImportedFont[]>(store("fonts").getAll()),
  )
    .catch((error) => {
      console.warn("Could not read imported fonts:", error);
      return [];
    })
    .then((fonts) => new Map(fonts.map((font) => [font.info.path, font])));
  return imported;
};

const bundledUrl = (src: string) =>
  `${import.meta.env.BASE_URL}fonts/${encodeURIComponent(src)}`;

export async function listFonts(): Promise<FontInfo[]> {
  return [
    ...[...(await getImported()).values()].map((font) => font.info),
    ...bundledFonts.map((font) => ({ ...font, path: bundledUrl(font.src) })),
  ];
}

export async function fontBytes(
  font: FontInfo,
): Promise<Uint8Array<ArrayBuffer>> {
  const own = (await getImported()).get(font.path);
  if (own) return own.bytes;
  const response = await fetch(font.path);
  if (!response.ok) throw new Error(`Could not download the font ${font.src}.`);
  return new Uint8Array(await response.arrayBuffer());
}

export const fontSource = async (font: FontInfo) =>
  (await fontBytes(font)).buffer;

export async function importFonts(): Promise<string[]> {
  const files = await pickFiles({ accept: ".ttf,.otf", multiple: true });
  if (files.length === 0) return [];

  const fonts = await Promise.all(
    files.map(async (file): Promise<ImportedFont> => {
      const bytes = await readBytes(file);
      try {
        if (!isFontFile(file.name)) throw new Error("Not a TTF or OTF file.");
        const metadata = parseFontMetadata(bytes);
        // The name table can be fine in a broken file: let the browser decide.
        await new FontFace(metadata.name, bytes).load();
        const path = PATH_PREFIX + file.name;
        return { info: { ...metadata, src: file.name, path }, bytes };
      } catch (error) {
        console.error(`Could not read the font ${file.name}:`, error);
        throw new Error(
          `"${file.name}" could not be read. Check that it is a valid TTF or OTF font.`,
        );
      }
    }),
  );

  const known = await getImported();
  fonts.forEach((font) => known.set(font.info.path, font));
  try {
    await transact(["fonts"], "readwrite", async (store) => {
      fonts.forEach((font) => store("fonts").put(font, font.info.path));
    });
    // Ask the browser not to clear it when space runs low.
    void navigator.storage?.persist?.().catch(() => {});
  } catch (error) {
    console.error("Could not store the imported fonts:", error);
    toast({
      title: "The font works only until you close this page",
      description: "Your browser didn't let the editor store it.",
    });
  }
  return fonts.map((font) => font.info.path);
}

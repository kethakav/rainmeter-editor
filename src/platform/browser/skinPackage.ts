// Pure packing of an exported skin into a .zip or .rmskin. No DOM or storage
// access, so it can be unit-tested.
import { zipSync, Zippable } from "fflate";
import type { SkinMetadata } from "@/services/SkinIniBuilder";

export interface NamedFile {
  name: string;
  bytes: Uint8Array;
}

export interface SkinFiles {
  folderName: string;
  ini: string;
  fonts: NamedFile[];
  /** Index i becomes @Resources/Images/i.png, as the INI refers to it. */
  images: Uint8Array[];
}

/** The same folder the Windows app writes. */
function skinFolder({ ini, fonts, images }: SkinFiles): Zippable {
  return {
    "skin.ini": new TextEncoder().encode(ini),
    "@Resources": {
      Fonts: Object.fromEntries(fonts.map((f) => [f.name, f.bytes])),
      Images: Object.fromEntries(images.map((b, i) => [`${i}.png`, b])),
    },
  };
}

export const packZip = (skin: SkinFiles): Uint8Array<ArrayBuffer> =>
  zipSync({ [skin.folderName]: skinFolder(skin) });

const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

// UTF-16LE with a byte order mark: read correctly by every Rainmeter version.
function utf16(text: string): Uint8Array {
  const bytes = new Uint8Array(2 + text.length * 2);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0xfeff, true);
  for (let i = 0; i < text.length; i++) {
    view.setUint16(2 + i * 2, text.charCodeAt(i), true);
  }
  return bytes;
}

/**
 * Rainmeter's installer package, as read by DialogInstall::ReadPackage in
 * Rainmeter's source (Library/DialogInstall.cpp): a zip with RMSKIN.ini at the
 * root and the skin under Skins/, followed by a 16-byte footer: zip size (int64, little
 * endian), flags (1 byte), "RMSKIN" and a NUL.
 */
export function packRmskin(
  skin: SkinFiles,
  metadata: SkinMetadata,
): Uint8Array<ArrayBuffer> {
  const options = [
    "[rmskin]",
    `Name=${oneLine(metadata.name) || skin.folderName}`,
    `Author=${oneLine(metadata.author)}`,
    `Version=${oneLine(metadata.version)}`,
    "LoadType=Skin",
    `Load=${skin.folderName}\\skin.ini`,
    "",
  ].join("\r\n");
  const zip = zipSync({
    "RMSKIN.ini": utf16(options),
    Skins: { [skin.folderName]: skinFolder(skin) },
  });

  const result = new Uint8Array(zip.length + 16);
  result.set(zip);
  new DataView(result.buffer).setBigInt64(zip.length, BigInt(zip.length), true);
  result.set(new TextEncoder().encode("RMSKIN"), zip.length + 9);
  return result;
}

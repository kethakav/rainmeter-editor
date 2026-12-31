import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { packRmskin, packZip, SkinFiles } from "./skinPackage";

const skin: SkinFiles = {
  folderName: "My Skin",
  ini: "[Rainmeter]\nUpdate=1000\n",
  fonts: [{ name: "Font One.ttf", bytes: new Uint8Array([1, 2, 3]) }],
  images: [new Uint8Array([4]), new Uint8Array([5, 6])],
};
const metadata = {
  name: "My: Skin",
  author: "Zoë\nLoad=evil",
  version: "1.2",
  description: "",
};

describe("packZip", () => {
  it("holds the folder the Windows app writes", () => {
    const files = unzipSync(packZip(skin));
    const contents = Object.keys(files).filter((name) => !name.endsWith("/"));
    expect(contents.sort()).toEqual([
      "My Skin/@Resources/Fonts/Font One.ttf",
      "My Skin/@Resources/Images/0.png",
      "My Skin/@Resources/Images/1.png",
      "My Skin/skin.ini",
    ]);
    expect(strFromU8(files["My Skin/skin.ini"])).toBe(skin.ini);
    expect(files["My Skin/@Resources/Images/1.png"]).toEqual(skin.images[1]);
  });

  it("keeps empty resource folders", () => {
    const files = unzipSync(packZip({ ...skin, fonts: [], images: [] }));
    expect(Object.keys(files)).toContain("My Skin/@Resources/Fonts/");
    expect(Object.keys(files)).toContain("My Skin/@Resources/Images/");
  });
});

// Checks what DialogInstall::ReadPackage in Rainmeter's source checks.
describe("packRmskin", () => {
  const data = packRmskin(skin, metadata);
  const zipSize = data.length - 16;
  const files = unzipSync(data.slice(0, zipSize));

  it("ends with the footer Rainmeter expects", () => {
    const footer = new DataView(data.buffer, zipSize);
    expect(footer.getBigInt64(0, true)).toBe(BigInt(zipSize));
    expect(footer.getUint8(8)).toBe(0);
    expect(strFromU8(data.slice(zipSize + 9))).toBe("RMSKIN\0");
  });

  it("has its options at the root and the skin under Skins", () => {
    expect(files["Skins/My Skin/skin.ini"]).toBeDefined();
    expect(files["Skins/My Skin/@Resources/Images/0.png"]).toBeDefined();
    const options = files["RMSKIN.ini"];
    expect([...options.slice(0, 2)]).toEqual([0xff, 0xfe]);
    expect(new TextDecoder("utf-16le").decode(options).split("\r\n")).toEqual([
      "[rmskin]",
      "Name=My: Skin",
      "Author=Zoë Load=evil",
      "Version=1.2",
      "LoadType=Skin",
      "Load=My Skin\\skin.ini",
      "",
    ]);
  });
});

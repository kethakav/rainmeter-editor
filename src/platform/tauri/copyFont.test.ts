import { beforeEach, describe, expect, it, vi } from "vitest";
import { copyFont } from "./copyFont";

const { files, locked } = vi.hoisted(() => ({
  files: new Map<string, Uint8Array>(),
  locked: new Set<string>(),
}));

vi.mock("@tauri-apps/plugin-fs", () => ({
  exists: async (path: string) => files.has(path),
  readFile: async (path: string) => files.get(path)!,
  copyFile: async (from: string, to: string) => {
    if (locked.has(to)) throw "os error 1224";
    files.set(to, files.get(from)!);
  },
}));

const copy = () => copyFont("editor.ttf", "skin.ttf", "Font.ttf");

describe("copyFont", () => {
  beforeEach(() => {
    files.clear();
    locked.clear();
    files.set("editor.ttf", new Uint8Array([1, 2, 3]));
  });

  it("copies new and changed fonts", async () => {
    await copy();
    expect(files.get("skin.ttf")).toEqual(files.get("editor.ttf"));
    files.set("skin.ttf", new Uint8Array([1, 2, 4]));
    await copy();
    expect(files.get("skin.ttf")).toEqual(files.get("editor.ttf"));
  });

  it("exports over a skin that Rainmeter has loaded", async () => {
    files.set("skin.ttf", new Uint8Array([1, 2, 3]));
    locked.add("skin.ttf");
    await expect(copy()).resolves.toBeUndefined();
  });

  it("explains when a loaded skin has another version of the font", async () => {
    files.set("skin.ttf", new Uint8Array([9]));
    locked.add("skin.ttf");
    await expect(copy()).rejects.toThrow("Unload the skin in Rainmeter");
  });
});

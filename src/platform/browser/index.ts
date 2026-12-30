// The web version: file pickers, downloads and browser storage. No server.
import {
  dataUrlToBytes,
  parseProject,
  pngToDataUrl,
  ProjectFile,
  PROJECT_EXTENSION,
  projectImageSources,
  replaceImageSources,
} from "@/services/ProjectSerializer";
import { fileNameOf } from "@/services/fileName";
import type { AutosavedProject, ExportRequest, Platform } from "../types";
import { BrowserDialogs } from "./BrowserDialogs";
import { requestResult, transact } from "./db";
import { askConfirm, askMissingImages, askSaveAs } from "./dialogs";
import { download, pickFiles } from "./files";
import { fontBytes, fontSource, importFonts, listFonts } from "./fonts";
import {
  addImage,
  getImageBytes,
  imageUrl,
  readAsPng,
  restoreImage,
} from "./imageStore";
import { packRmskin, packZip } from "./skinPackage";

const BUNDLED_IMAGES = [
  "image-placeholder.png",
  "Needle.png",
  "RotatorBackground.png",
  "RotatorBackground2.png",
];
// Where the Windows app keeps the same files.
const BUNDLED_IMAGE_PATH = /_up_[\\/]public[\\/]images[\\/]([^\\/]+)$/;

const bundledKeys = new Map<string, string>();

async function bundledImage(fileName: string): Promise<string> {
  let key = bundledKeys.get(fileName);
  if (!key) {
    const response = await fetch(
      `${import.meta.env.BASE_URL}images/${fileName}`,
    );
    if (!response.ok) throw new Error(`Could not download ${fileName}.`);
    key = addImage(new Uint8Array(await response.arrayBuffer()));
    bundledKeys.set(fileName, key);
  }
  return key;
}

const importImageFile = async (file: File) => addImage(await readAsPng(file));

/** Add the image data the project's layers use, for a self-contained file. */
function embedImages(project: ProjectFile): ProjectFile {
  const images: Record<string, string> = {};
  for (const source of projectImageSources(project)) {
    const bytes = getImageBytes(source);
    if (bytes) images[source] = pngToDataUrl(bytes);
  }
  return Object.keys(images).length > 0 ? { ...project, images } : project;
}

async function prepareProject(project: ProjectFile) {
  const { images = {}, ...rest } = project;
  for (const [source, dataUrl] of Object.entries(images)) {
    restoreImage(source, dataUrlToBytes(dataUrl));
  }

  const replacements = new Map<string, string>();
  const missing: string[] = [];
  for (const source of projectImageSources(rest)) {
    if (getImageBytes(source)) continue;
    const bundled = source.match(BUNDLED_IMAGE_PATH)?.[1];
    if (bundled && BUNDLED_IMAGES.includes(bundled)) {
      replacements.set(source, await bundledImage(bundled));
    } else {
      missing.push(source);
    }
  }

  let changed = false;
  if (missing.length > 0) {
    const found = await askMissingImages(missing);
    if (!found) return null;
    found.forEach((key, source) => replacements.set(source, key));
    changed = found.size > 0;
  }
  return { project: replaceImageSources(rest, replacements), changed };
}

async function exportSkin(request: ExportRequest) {
  const { build, folderName, format, metadata } = request;
  const { ini, fontsToCopy, imagesToCopy, fonts } = await build();

  const missing = imagesToCopy.filter((source) => !getImageBytes(source));
  if (missing.length > 0) {
    throw new Error(
      `These images are missing: ${missing.map(fileNameOf).join(", ")}. Select each of those layers and pick its image again.`,
    );
  }

  const skin = {
    folderName,
    ini,
    fonts: await Promise.all(
      fontsToCopy.map(async (src) => ({
        name: src,
        bytes: await fontBytes(fonts.find((font) => font.src === src)!),
      })),
    ),
    images: imagesToCopy.map((source) => getImageBytes(source)!),
  };

  if (format === "rmskin") {
    const fileName = `${folderName}.rmskin`;
    download(packRmskin(skin, metadata), fileName);
    return {
      status: "exported" as const,
      description: `Downloaded ${fileName}. Open it on a PC with Rainmeter to install the skin.`,
    };
  }
  const fileName = `${folderName}.zip`;
  download(packZip(skin), fileName, "application/zip");
  return {
    status: "exported" as const,
    description: `Downloaded ${fileName}. Unzip it into Documents\\Rainmeter\\Skins, then choose Refresh all in Rainmeter and load it from Manage.`,
  };
}

const autosave = {
  async load(): Promise<AutosavedProject | null> {
    return transact(["project", "images"], "readonly", async (store) => {
      const saved = await requestResult<AutosavedProject | undefined>(
        store("project").get("current"),
      );
      if (!saved) return null;
      const keys = projectImageSources(parseProject(saved.json));
      await Promise.all(
        keys.map(async (key) => {
          const bytes = await requestResult(store("images").get(key));
          if (bytes) restoreImage(key, bytes);
        }),
      );
      return saved;
    });
  },

  async store(project: AutosavedProject) {
    const used = projectImageSources(JSON.parse(project.json));
    await transact(["project", "images"], "readwrite", async (store) => {
      store("project").put(project, "current");
      // Compare with what is stored now, not with what this tab stored before:
      // another tab may have replaced it.
      const stored = await requestResult(store("images").getAllKeys());
      for (const key of used) {
        const bytes = getImageBytes(key);
        if (bytes && !stored.includes(key)) store("images").put(bytes, key);
      }
      for (const key of stored) {
        if (!used.includes(String(key))) store("images").delete(key);
      }
    });
  },
};

export const browserPlatform: Platform = {
  kind: "browser",
  exportFormats: ["zip", "rmskin"],
  Dialogs: BrowserDialogs,
  confirm: askConfirm,

  async pickImage() {
    const [file] = await pickFiles({ accept: "image/*" });
    return file ? importImageFile(file) : null;
  },
  importImageFile,
  bundledImage,
  imageUrl,

  listFonts,
  fontSource,
  importFonts,

  async saveProjectFile(project, suggestedPath) {
    const extension = `.${PROJECT_EXTENSION}`;
    const withoutExtension = (name: string) =>
      name.toLowerCase().endsWith(extension)
        ? name.slice(0, -extension.length)
        : name;
    const name = await askSaveAs(
      withoutExtension(fileNameOf(suggestedPath ?? "Untitled")),
    );
    if (!name) return null;
    const fileName = withoutExtension(name) + extension;
    const json = JSON.stringify(embedImages(project), null, 2);
    download(json, fileName);
    return fileName;
  },

  async openProjectFile() {
    const [file] = await pickFiles({ accept: `.${PROJECT_EXTENSION}` });
    return file ? { path: file.name, text: await file.text() } : null;
  },

  prepareProject,
  exportSkin,

  async installCloseGuard(hasUnsavedChanges) {
    window.addEventListener("beforeunload", (event) => {
      if (hasUnsavedChanges()) event.preventDefault();
    });
    // A file dropped beside the canvas would replace the page.
    for (const type of ["dragover", "drop"]) {
      window.addEventListener(type, (event) => event.preventDefault());
    }
  },

  // A web page is always the latest version.
  checkForUpdates: async () => {},

  autosave,
};

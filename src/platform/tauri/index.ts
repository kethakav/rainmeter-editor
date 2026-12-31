// The Windows app: native dialogs and files through the Tauri plugins.
import { convertFileSrc } from "@tauri-apps/api/core";
import { appLocalDataDir, join, resourceDir } from "@tauri-apps/api/path";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import {
  copyFile,
  exists,
  mkdir,
  readTextFile,
  writeFile,
} from "@tauri-apps/plugin-fs";
import {
  dataUrlToBytes,
  PROJECT_EXTENSION,
  replaceImageSources,
} from "@/services/ProjectSerializer";
import type { ConfirmOptions, ExportRequest, Platform } from "../types";
import { checkForAppUpdates } from "./checkForAppUpdates";
import { copyFont } from "./copyFont";
import { fontSource, importFonts, listFonts } from "./fonts";

const projectFilters = [
  { name: "Rainmeter Editor Project", extensions: [PROJECT_EXTENSION] },
];

const confirm = ({ message, okLabel, title, cancelLabel }: ConfirmOptions) =>
  ask(message, {
    title,
    kind: "warning",
    okLabel,
    cancelLabel: cancelLabel ?? "Cancel",
  });

/**
 * Create `<parent>/<skin name>` and write the skin into it. If that folder
 * exists, ask before writing into it. Throws on I/O errors.
 */
async function exportSkin({ folderName, build }: ExportRequest) {
  const parent = await open({
    title: "Choose where to create the skin folder",
    directory: true,
  });
  if (typeof parent !== "string") return { status: "cancelled" as const };

  const skinPath = `${parent}/${folderName}`;
  if (await exists(skinPath)) {
    const replace = await confirm({
      title: "Skin folder already exists",
      message: `A folder named "${folderName}" already exists there. Replace its skin.ini and copy the fonts and images into it?`,
      okLabel: "Replace",
    });
    if (!replace) return { status: "cancelled" as const };
  }

  const resourcesPath = `${skinPath}/@Resources`;
  await mkdir(`${resourcesPath}/Fonts`, { recursive: true });
  await mkdir(`${resourcesPath}/Images`, { recursive: true });

  const { ini, fontsToCopy, imagesToCopy, fonts } = await build();

  for (const src of fontsToCopy) {
    const path = fonts.find((font) => font.src === src)?.path;
    if (path && (await exists(path))) {
      await copyFont(path, `${resourcesPath}/Fonts/${src}`, src);
    }
  }

  // Awaited, so a failed copy fails the export
  for (const [index, image] of imagesToCopy.entries()) {
    await copyFile(image, `${resourcesPath}/Images/${index}.png`);
  }

  await writeFile(`${skinPath}/skin.ini`, new TextEncoder().encode(ini));

  return {
    status: "exported" as const,
    description: `Saved to ${skinPath}. In Rainmeter, choose Refresh all, then load it from Manage.`,
  };
}

export const tauriPlatform: Platform = {
  kind: "tauri",
  exportFormats: ["folder"],
  confirm,

  async pickImage() {
    return open({
      title: "Select an Image",
      filters: [{ name: "Images", extensions: ["png"] }],
    });
  },
  bundledImage: async (fileName) =>
    join(await resourceDir(), `_up_/public/images/${fileName}`),
  imageUrl: (source) => convertFileSrc(source),

  listFonts,
  fontSource,
  importFonts,

  async saveProjectFile(project, suggestedPath) {
    let path = await save({
      title: "Save Project",
      defaultPath: suggestedPath ?? `Untitled.${PROJECT_EXTENSION}`,
      filters: projectFilters,
    });
    if (!path) return null;
    if (!path.toLowerCase().endsWith(`.${PROJECT_EXTENSION}`)) {
      path = `${path}.${PROJECT_EXTENSION}`;
    }
    const json = JSON.stringify(project, null, 2);
    await writeFile(path, new TextEncoder().encode(json));
    return path;
  },

  async openProjectFile() {
    const path = await open({
      title: "Open Project",
      multiple: false,
      directory: false,
      filters: projectFilters,
    });
    return path ? { path, text: await readTextFile(path) } : null;
  },

  // Projects from the browser version carry their images: write them to disk,
  // so layers hold a path like everywhere else in this app.
  async prepareProject(project) {
    const images = Object.entries(project.images ?? {});
    if (images.length === 0) return { project, changed: false };

    const folder = await join(await appLocalDataDir(), "images");
    await mkdir(folder, { recursive: true });
    const paths = new Map<string, string>();
    for (const [source, dataUrl] of images) {
      const fileName = `${source.replace(/[^\w-]/g, "_")}.png`;
      const path = await join(folder, fileName);
      await writeFile(path, dataUrlToBytes(dataUrl));
      paths.set(source, path);
    }
    return {
      project: { ...replaceImageSources(project, paths), images: undefined },
      changed: false,
    };
  },

  exportSkin,

  /**
   * Once a close-requested listener exists, Tauri leaves closing to it: the
   * window is destroyed only if the handler doesn't call preventDefault (needs
   * the `core:window:allow-destroy` permission). So any error here closes the
   * window rather than leaving the user unable to quit.
   */
  async installCloseGuard(hasUnsavedChanges) {
    await getCurrentWindow().onCloseRequested(async (event) => {
      let unsaved = false;
      try {
        unsaved = hasUnsavedChanges();
      } catch (error) {
        console.error("Could not check for unsaved changes:", error);
      }
      if (!unsaved) return;

      try {
        const close = await confirm({
          title: "Unsaved changes",
          message:
            "The current project has unsaved changes. Close without saving?",
          okLabel: "Close without saving",
        });
        if (!close) event.preventDefault();
      } catch (error) {
        console.error("Could not show the unsaved changes dialog:", error);
      }
    });
  },

  checkForUpdates: () => checkForAppUpdates(false),
};

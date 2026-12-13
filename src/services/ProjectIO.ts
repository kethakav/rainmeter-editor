// ProjectIO.ts
// File side of project save/load: dialogs and the fs plugin. The JSON format
// lives in ProjectSerializer.ts; rebuilding the canvas in LayerManager.
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeFile } from "@tauri-apps/plugin-fs";
import { layerManager } from "./LayerManager";
import { parseProject, PROJECT_EXTENSION } from "./ProjectSerializer";

const filters = [
  { name: "Rainmeter Editor Project", extensions: [PROJECT_EXTENSION] },
];

/** Path of the project last saved or opened, offered again by the dialogs. */
let currentProjectPath: string | null = null;

export const fileNameOf = (path: string) => path.split(/[\\/]/).pop() ?? path;

/** Ask for a file and save the project there. Returns the path, or null if cancelled. */
export async function saveProject(): Promise<string | null> {
  let path = await save({
    title: "Save Project",
    defaultPath: currentProjectPath ?? `Untitled.${PROJECT_EXTENSION}`,
    filters,
  });
  if (!path) return null;
  if (!path.toLowerCase().endsWith(`.${PROJECT_EXTENSION}`)) {
    path = `${path}.${PROJECT_EXTENSION}`;
  }

  const project = layerManager.getProjectSnapshot();
  const json = JSON.stringify(project, null, 2);
  await writeFile(path, new TextEncoder().encode(json));
  layerManager.markSaved(project);
  currentProjectPath = path;
  return path;
}

/**
 * Ask for a project file and load it, replacing the current one. Warns first
 * if there are unsaved changes. Returns the path, or null if cancelled.
 */
export async function openProject(): Promise<string | null> {
  if (layerManager.hasUnsavedChanges()) {
    const discard = await ask(
      "The current project has unsaved changes. Discard them and open another project?",
      {
        title: "Unsaved changes",
        kind: "warning",
        okLabel: "Discard and open",
        cancelLabel: "Cancel",
      },
    );
    if (!discard) return null;
  }

  const path = await open({
    title: "Open Project",
    multiple: false,
    directory: false,
    filters,
  });
  if (!path) return null;

  const project = parseProject(await readTextFile(path));
  await layerManager.loadProject(project);
  currentProjectPath = path;
  return path;
}

// ProjectIO.ts
// Project save/open/new as the user sees them. The JSON format lives in
// ProjectSerializer.ts, files and dialogs in the platform, rebuilding the
// canvas in LayerManager.
import { platform } from "@/platform";
import { layerManager } from "./LayerManager";
import { localFontManager } from "./LocalFontManager";
import { parseProject, projectFontFamilies } from "./ProjectSerializer";

/** Path of the project last saved or opened, offered again by the dialogs. */
let currentProjectPath: string | null = null;

export const getProjectPath = () => currentProjectPath;
export const setProjectPath = (path: string | null) => {
  currentProjectPath = path;
};

/** Ask for a file and save the project there. Returns the path, or null if cancelled. */
export async function saveProject(): Promise<string | null> {
  const project = layerManager.getProjectSnapshot();
  const path = await platform.saveProjectFile(project, currentProjectPath);
  if (!path) return null;
  layerManager.markSaved(project);
  currentProjectPath = path;
  return path;
}

const confirmDiscard = async (action: string, okLabel: string) =>
  !layerManager.hasUnsavedChanges() ||
  platform.confirm({
    title: "Unsaved changes",
    message: `The current project has unsaved changes. Discard them and ${action}?`,
    okLabel,
  });

export interface OpenResult {
  path: string;
  /** Fonts the project uses that aren't available here. */
  missingFonts: string[];
}

/**
 * Ask for a project file and load it, replacing the current one. Warns first
 * if there are unsaved changes. Returns null if cancelled.
 */
export async function openProject(): Promise<OpenResult | null> {
  if (!(await confirmDiscard("open another project", "Discard and open"))) {
    return null;
  }

  const file = await platform.openProjectFile();
  if (!file) return null;

  const prepared = await platform.prepareProject(parseProject(file.text));
  if (!prepared) return null;
  await layerManager.loadProject(prepared.project, {
    unsaved: prepared.changed,
  });
  currentProjectPath = file.path;

  const fonts = localFontManager.getCachedFonts();
  const missingFonts = projectFontFamilies(prepared.project).filter(
    // Arial comes with Windows, so it needs no font file.
    (family) => family !== "Arial" && !fonts.some((f) => f.name === family),
  );
  return { path: file.path, missingFonts };
}

/** Start over with an empty skin. Returns false if cancelled. */
export async function newProject(): Promise<boolean> {
  if (!layerManager.blankProject) return false;
  if (!(await confirmDiscard("start a new project", "Discard and start"))) {
    return false;
  }
  await layerManager.loadProject(layerManager.blankProject);
  currentProjectPath = null;
  return true;
}

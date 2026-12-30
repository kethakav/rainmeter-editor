// projectActions.ts
// Save/open/new as user actions: run ProjectIO and report the result in a
// toast. Shared by the left sidebar buttons and the keyboard shortcuts.
import { toast } from "@/hooks/use-toast";
import { fileNameOf } from "./fileName";
import { newProject, openProject, saveProject } from "./ProjectIO";

// One dialog at a time: a second click or shortcut while one is open is ignored.
let busy = false;

async function run(action: () => Promise<void>, failureTitle: string) {
  if (busy) return;
  busy = true;
  try {
    await action();
  } catch (error) {
    console.error(`${failureTitle}:`, error);
    toast({
      title: failureTitle,
      description: error instanceof Error ? error.message : String(error),
      variant: "destructive",
    });
  } finally {
    busy = false;
  }
}

const savedListeners = new Set<() => void>();
/** Called after the project was saved to a file. */
export const subscribeToProjectSaved = (listener: () => void) => {
  savedListeners.add(listener);
};

export const saveProjectAction = () =>
  run(async () => {
    const path = await saveProject();
    if (!path) return;
    toast({ title: "Project saved", description: fileNameOf(path) });
    savedListeners.forEach((listener) => listener());
  }, "Could not save the project");

export const openProjectAction = () =>
  run(async () => {
    const result = await openProject();
    if (!result) return;
    const { path, missingFonts } = result;
    if (missingFonts.length === 0) {
      toast({ title: "Project opened", description: fileNameOf(path) });
      return;
    }
    toast({
      title: "Project opened, but fonts are missing",
      description: `${missingFonts.join(", ")}. Import them from a text layer's properties, or pick another font.`,
    });
  }, "Could not open the project");

export const newProjectAction = () =>
  run(async () => {
    await newProject();
  }, "Could not start a new project");

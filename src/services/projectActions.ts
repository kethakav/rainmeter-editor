// projectActions.ts
// Save/open as user actions: run ProjectIO and report the result in a toast.
// Shared by the left sidebar buttons and the Ctrl+S / Ctrl+O shortcuts.
import { toast } from "@/hooks/use-toast";
import { fileNameOf, openProject, saveProject } from "./ProjectIO";

// One dialog at a time: a second click or shortcut while one is open is ignored.
let busy = false;

async function run(
  action: () => Promise<string | null>,
  successTitle: string,
  failureTitle: string,
) {
  if (busy) return;
  busy = true;
  try {
    const path = await action();
    if (path) toast({ title: successTitle, description: fileNameOf(path) });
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

export const saveProjectAction = () =>
  run(saveProject, "Project saved", "Could not save the project");

export const openProjectAction = () =>
  run(openProject, "Project opened", "Could not open the project");

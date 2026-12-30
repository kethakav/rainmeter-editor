// autosave.ts
// Keeps the current project across reloads where the platform supports it
// (the browser version). Stores what undo/redo recorded, so it runs after each
// finished interaction and never has to take a snapshot itself.
import { toast } from "@/hooks/use-toast";
import { platform } from "@/platform";
import { layerManager } from "./LayerManager";
import { subscribeToProjectSaved } from "./projectActions";
import { getProjectPath, setProjectPath } from "./ProjectIO";
import { parseProject } from "./ProjectSerializer";
import {
  getRecordedState,
  getUndoState,
  subscribeToUndoState,
} from "./undoRedo";

const STORE_DELAY_MS = 300;

let installed = false;

/** Restore the last session, then start storing. Call once, outside React. */
export function installAutosave() {
  if (installed || !platform.autosave) return;
  installed = true;

  let timer: ReturnType<typeof setTimeout> | undefined;
  let warned = false;

  const store = async () => {
    clearTimeout(timer);
    timer = undefined;
    const json = getRecordedState();
    if (json === undefined || getUndoState().restoring) return;
    try {
      await platform.autosave!.store({
        json,
        saved: layerManager.isSavedState(json),
        path: getProjectPath(),
      });
    } catch (error) {
      console.error("Autosave failed:", error);
      if (warned) return;
      warned = true;
      toast({
        title: "Autosave isn't working",
        description:
          "Your browser didn't let the editor store this project. Use Save Project to keep it.",
        variant: "destructive",
      });
    }
  };

  const start = () => {
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void store(), STORE_DELAY_MS);
    };
    subscribeToUndoState(schedule);
    subscribeToProjectSaved(schedule);
    // Phones may close a hidden page without further notice.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && timer) void store();
    });
  };

  const restore = async () => {
    try {
      const last = await platform.autosave!.load();
      if (last) {
        await layerManager.loadProject(parseProject(last.json), {
          unsaved: !last.saved,
        });
        setProjectPath(last.path);
      }
    } catch (error) {
      console.error("Could not restore the last session:", error);
      toast({
        title: "Could not restore your last session",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    }
    start();
  };

  // The canvas announces its first project when it is ready.
  let started = false;
  const restoreOnce = () => {
    if (started) return;
    started = true;
    void restore();
  };
  if (layerManager.getSkinBackground()) restoreOnce();
  else layerManager.subscribeToProjectReset(restoreOnce);
}

// undoRedo.ts
// Undo/redo for the whole editor, built on project snapshots
// (LayerManager.getProjectSnapshot / loadProject). See docs/decisions.md.
//
// A step is recorded shortly after the user finishes an interaction (pointer
// up, key up, form change) or after layers are added/removed/reordered, if the
// snapshot differs from the last one, so a drag or a burst of typing is one step.
import { toast } from "@/hooks/use-toast";
import { History } from "./History";
import { layerManager } from "./LayerManager";
import { parseProject } from "./ProjectSerializer";

/** Quiet time after an interaction before a step is recorded. */
const CAPTURE_DELAY_MS = 300;

const history = new History<string>();
let restoring = false;
let captureTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export interface UndoState {
  canUndo: boolean;
  canRedo: boolean;
  /** An undo/redo is being applied. */
  restoring: boolean;
}

export function getUndoState(): UndoState {
  return {
    canUndo: !restoring && history.canUndo,
    canRedo: !restoring && history.canRedo,
    restoring,
  };
}

export function subscribeToUndoState(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** JSON of the editor state last recorded, if any. */
export const getRecordedState = () => history.current;

const notify = () => listeners.forEach((listener) => listener());

const snapshotJson = () => JSON.stringify(layerManager.getProjectSnapshot());

function capture() {
  clearTimeout(captureTimer);
  if (restoring || history.current === undefined) return;
  if (history.record(snapshotJson())) notify();
}

function scheduleCapture() {
  if (restoring) return;
  clearTimeout(captureTimer);
  captureTimer = setTimeout(() => capture(), CAPTURE_DELAY_MS);
}

function resetHistory() {
  clearTimeout(captureTimer);
  history.reset(snapshotJson());
  notify();
}

async function restore(json: string) {
  restoring = true;
  notify();
  try {
    await layerManager.loadProject(parseProject(json), { isUndoStep: true });
  } catch (error) {
    console.error("Could not restore the previous state:", error);
    toast({
      title: "Could not undo",
      description: error instanceof Error ? error.message : String(error),
      variant: "destructive",
    });
  } finally {
    restoring = false;
    notify();
  }
}

export async function undo() {
  if (restoring) return;
  capture(); // Record a change still waiting for its delay first.
  const json = history.undo();
  if (json !== undefined) await restore(json);
}

export async function redo() {
  if (restoring) return;
  capture();
  const json = history.redo();
  if (json !== undefined) await restore(json);
}

let installed = false;

/** Start recording. Call once, outside React (like the close guard). */
export function installUndoHistory() {
  if (installed) return;
  installed = true;
  layerManager.subscribeToProjectReset(resetHistory);
  resetHistory();
  layerManager.subscribeToLayerChanges(scheduleCapture);
  for (const type of ["pointerup", "keyup", "change"]) {
    document.addEventListener(type, scheduleCapture, true);
  }
}

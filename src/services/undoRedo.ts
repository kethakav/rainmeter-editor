// undoRedo.ts
// Undo/redo for the whole editor, built on project snapshots
// (LayerManager.getProjectSnapshot / loadProject). See docs/decisions.md.
//
// A step is recorded shortly after the user finishes an interaction (pointer
// up, key up, form change) or after layers are added/removed/reordered, if the
// snapshot differs from the last one. Snapshots are compared, so it doesn't
// matter which code path changed the canvas: property panels edit Fabric
// objects directly and fire no LayerManager events.
import { ActiveSelection } from "fabric";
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

// JSON of the editor state. With a multi-selection, getProjectSnapshot briefly
// dissolves and recreates it (firing selection events), so background captures
// skip that case; undo/redo pass `includeMultiSelection` to capture it anyway.
function snapshotJson(includeMultiSelection: boolean): string | null {
  const canvas = layerManager.getCanvas();
  if (!canvas) return null;
  if (
    !includeMultiSelection &&
    canvas.getActiveObject() instanceof ActiveSelection
  ) {
    return null;
  }
  return JSON.stringify(layerManager.getProjectSnapshot());
}

function capture(includeMultiSelection = false) {
  clearTimeout(captureTimer);
  // No baseline yet (canvas still starting): nothing to record against.
  if (restoring || history.current === undefined) return;
  const json = snapshotJson(includeMultiSelection);
  if (json !== null && history.record(json)) notify();
}

function scheduleCapture() {
  if (restoring) return;
  clearTimeout(captureTimer);
  captureTimer = setTimeout(() => capture(), CAPTURE_DELAY_MS);
}

function resetHistory() {
  clearTimeout(captureTimer);
  const json = snapshotJson(true);
  if (json !== null) history.reset(json);
  notify();
}

async function restore(json: string) {
  restoring = true;
  notify();
  const selectedIds = layerManager.getSelectedLayers().map((l) => l.id);
  try {
    await layerManager.loadProject(parseProject(json), { isUndoStep: true });
    // Keep the selection when the same single layer still exists.
    const [id] = selectedIds;
    if (
      selectedIds.length === 1 &&
      layerManager.layers.some((l) => l.id === id)
    ) {
      layerManager.selectLayer(id);
    }
    // A rebuilt state can serialize slightly differently (number rounding);
    // store that form so the next capture doesn't see a change and drop redo.
    const fresh = snapshotJson(true);
    if (fresh !== null) history.replaceCurrent(fresh);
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
  capture(true); // Record a change still waiting for its delay first.
  const json = history.undo();
  if (json !== undefined) await restore(json);
}

export async function redo() {
  if (restoring) return;
  capture(true);
  const json = history.redo();
  if (json !== undefined) await restore(json);
}

let installed = false;

/** Start recording. Call once, outside React (like the close guard). */
export function installUndoHistory() {
  if (installed) return;
  installed = true;
  layerManager.subscribeToProjectReset(resetHistory);
  // The canvas may already be set up (baseline made before this ran).
  if (layerManager.getCanvas() && layerManager.getSkinBackground()) {
    resetHistory();
  }
  layerManager.subscribeToLayerChanges(scheduleCapture);
  for (const type of ["pointerup", "keyup", "change"]) {
    document.addEventListener(type, scheduleCapture, true);
  }
}

// Editor-wide keyboard shortcuts (tools, delete, nudge, undo, save/open). Called
// from the window keydown listener in CanvasRenderer.
import type { IText } from "fabric";
import { layerManager } from "./LayerManager";
import { openProjectAction, saveProjectAction } from "./projectActions";
import { redo, undo } from "./undoRedo";

// Single-key tool shortcuts. Also shown in the toolbar tooltips.
export const TOOL_SHORTCUTS: Record<string, string> = {
  select: "V",
  text: "T",
  image: "I",
  shape: "S",
  rotator: "R",
  bar: "B",
};

const KEY_TO_TOOL = Object.fromEntries(
  Object.entries(TOOL_SHORTCUTS).map(([tool, key]) => [
    key.toLowerCase(),
    tool,
  ]),
);

// True while the user is typing in a form field or editing text on the canvas,
// where keys must keep their normal meaning.
export function isTypingTarget(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (
    el &&
    (el.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))
  ) {
    return true;
  }
  const active = layerManager.getCanvas()?.getActiveObject() as
    Partial<IText> | undefined;
  return Boolean(active?.isEditing);
}

// Handles the shortcut if `e` is one. Returns true when it was handled.
export function handleEditorShortcut(e: KeyboardEvent): boolean {
  // Ctrl+S / Ctrl+O work even while typing in a field, like in other editors.
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
    const key = e.key.toLowerCase();
    if (key === "s") {
      void saveProjectAction();
      return true;
    }
    if (key === "o") {
      void openProjectAction();
      return true;
    }
  }

  // In a text field, Ctrl+Z stays the field's own text undo.
  if (isTypingTarget(e)) return false;

  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    const key = e.key.toLowerCase();
    if (key === "z" && !e.shiftKey) {
      void undo();
      return true;
    }
    if ((key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey)) {
      void redo();
      return true;
    }
  }

  const canvas = layerManager.getCanvas();
  const hasModifier = e.ctrlKey || e.metaKey || e.altKey;

  if (e.key === "Delete" || e.key === "Backspace") {
    if (layerManager.getSelectedLayers().length === 0) return false;
    layerManager.removeSelectedLayers();
    return true;
  }

  const arrows: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  if (e.key in arrows && !hasModifier) {
    if (layerManager.getSelectedLayers().length === 0) return false;
    const step = e.shiftKey ? 10 : 1;
    const [dx, dy] = arrows[e.key];
    layerManager.nudgeSelectedLayers(dx * step, dy * step);
    return true;
  }

  if (e.key === "Escape") {
    if (layerManager.activeTool !== "select") {
      layerManager.setActiveTool("select");
    } else {
      canvas?.discardActiveObject();
      canvas?.renderAll();
    }
    return true;
  }

  const tool = KEY_TO_TOOL[e.key.toLowerCase()];
  if (tool && !hasModifier && !e.shiftKey) {
    layerManager.setActiveTool(tool);
    return true;
  }

  return false;
}

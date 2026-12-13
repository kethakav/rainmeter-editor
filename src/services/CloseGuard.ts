// CloseGuard.ts
// Ask before the window closes with unsaved project changes.
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask } from "@tauri-apps/plugin-dialog";
import { layerManager } from "./LayerManager";

/**
 * Once a close-requested listener exists, Tauri leaves closing to it: the
 * window is destroyed only if the handler doesn't call preventDefault (needs
 * the `core:window:allow-destroy` permission). So any error here closes the
 * window rather than leaving the user unable to quit.
 */
export async function installCloseGuard(): Promise<() => void> {
  return getCurrentWindow().onCloseRequested(async (event) => {
    let unsaved = false;
    try {
      unsaved = layerManager.hasUnsavedChanges();
    } catch (error) {
      console.error("Could not check for unsaved changes:", error);
    }
    if (!unsaved) return;

    try {
      const close = await ask(
        "The current project has unsaved changes. Close without saving?",
        {
          title: "Unsaved changes",
          kind: "warning",
          okLabel: "Close without saving",
          cancelLabel: "Cancel",
        },
      );
      if (!close) event.preventDefault();
    } catch (error) {
      console.error("Could not show the unsaved changes dialog:", error);
    }
  });
}

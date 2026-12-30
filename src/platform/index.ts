// The platform the editor runs on (see types.ts). Chosen once, at startup, by
// looking for Tauri, so one build works both in the app window and in a
// browser, and each side only downloads its own code.
import type { Platform } from "./types";

export type * from "./types";

/** Set before the UI renders. Read it inside functions, not at module level. */
export let platform: Platform;

export async function initPlatform() {
  platform =
    "__TAURI_INTERNALS__" in window
      ? (await import("./tauri")).tauriPlatform
      : (await import("./browser")).browserPlatform;
}

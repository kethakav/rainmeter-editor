// Browser-only stand-in for the Tauri runtime, so `npm run dev` can be opened
// in a normal browser (UI work, screenshots, agent previews). Only loaded in
// dev when the page is not running inside Tauri; never part of the app build.
//
// File dialogs return "cancelled", the font/asset folders are empty, and file
// writes are no-ops, so export and font import do nothing here. Unknown
// commands log a warning: add a case below when a new Tauri call shows up.
import {
  mockConvertFileSrc,
  mockIPC,
  mockWindows,
} from "@tauri-apps/api/mocks";

const MOCK_ROOT = "C:\\mock";

export function installTauriBrowserMock() {
  mockWindows("main");
  mockConvertFileSrc("windows");
  mockIPC(async (cmd, payload) => {
    const args = (payload ?? {}) as Record<string, unknown>;
    switch (cmd) {
      // @tauri-apps/api/path
      case "plugin:path|resolve_directory":
        return MOCK_ROOT as never;
      case "plugin:path|join":
        return (args.paths as string[]).join("\\") as never;

      // @tauri-apps/api/event (window close guard)
      case "plugin:event|listen":
        return 1 as never;
      case "plugin:event|unlisten":
        return null as never;

      // @tauri-apps/plugin-fs
      case "plugin:fs|read_dir":
        return [] as never;
      case "plugin:fs|exists":
        return false as never;
      case "plugin:fs|mkdir":
      case "plugin:fs|copy_file":
      case "plugin:fs|write_file":
        return null as never;

      // @tauri-apps/plugin-dialog: behave as if the user cancelled
      case "plugin:dialog|open":
      case "plugin:dialog|save":
        return null as never;
      case "plugin:dialog|ask":
      case "plugin:dialog|confirm":
        return false as never;
      case "plugin:dialog|message":
        return "Ok" as never;

      // @tauri-apps/plugin-updater: no update available
      case "plugin:updater|check":
        return { available: false } as never;

      default:
        console.warn("[tauri mock] unhandled command", cmd, args);
        return null as never;
    }
  });
}

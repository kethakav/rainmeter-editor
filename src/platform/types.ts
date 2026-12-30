// What the editor needs from the machine it runs on: files, dialogs, fonts,
// images. `tauri/` implements it for the Windows app, `browser/` for the web
// version. Nothing outside `tauri/` may import from `@tauri-apps`.
import type { ComponentType } from "react";
import type { SkinIniResult, SkinMetadata } from "@/services/SkinIniBuilder";
import type { ProjectFile } from "@/services/ProjectSerializer";

export interface FontInfo {
  /** Full name, used as the canvas font family, e.g. "JetBrains Mono Bold". */
  name: string;
  familyName: string;
  subfamily: string;
  /** File name, also its name in the exported @Resources/Fonts. */
  src: string;
  /** Unique location: a file path, or a browser storage key. */
  path: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  okLabel: string;
  cancelLabel?: string;
}

export interface OpenedProject {
  /** Path or file name; shown to the user and offered again when saving. */
  path: string;
  text: string;
}

export interface PreparedProject {
  project: ProjectFile;
  /** True if the project now differs from the file it came from. */
  changed: boolean;
}

export type ExportFormat = "folder" | "zip" | "rmskin";

export interface ExportRequest {
  metadata: SkinMetadata;
  /** `metadata.name` made safe as a Windows folder name. */
  folderName: string;
  format: ExportFormat;
  /** Generates the skin; called once the user has picked where it goes. */
  build: () => Promise<SkinIniResult & { fonts: FontInfo[] }>;
}

export type ExportResult =
  { status: "exported"; description: string } | { status: "cancelled" };

export interface AutosavedProject {
  json: string;
  /** False if the project had changes that were not saved to a file. */
  saved: boolean;
  path: string | null;
}

export interface Platform {
  kind: "tauri" | "browser";
  /** Export choices to offer, main one first. */
  exportFormats: ExportFormat[];

  /** Rendered once in the layout, if the platform draws its own dialogs. */
  Dialogs?: ComponentType;

  confirm(options: ConfirmOptions): Promise<boolean>;

  // Images. Layers hold an "image source" string: an absolute path in the
  // Windows app, the key of a stored image in the browser.
  /** Let the user pick an image. Resolves null if cancelled. */
  pickImage(): Promise<string | null>;
  /** Take an image dropped on the page. Browser only. */
  importImageFile?(file: File): Promise<string>;
  /** Image source of a file in `public/images`. */
  bundledImage(fileName: string): Promise<string>;
  /**
   * URL the canvas can load. `size` is the size a stand-in should have if the
   * image can't be found.
   */
  imageUrl(source: string, size?: { width: number; height: number }): string;

  // Fonts
  /** Every font the user can pick, imported ones first. */
  listFonts(): Promise<FontInfo[]>;
  /** Source for `new FontFace()`. */
  fontSource(font: FontInfo): Promise<string | ArrayBuffer>;
  /** Let the user pick font files and keep them. Returns their `path`s. */
  importFonts(): Promise<string[]>;

  // Project files
  /** Save the project. Returns where, or null if cancelled. */
  saveProjectFile(
    project: ProjectFile,
    suggestedPath: string | null,
  ): Promise<string | null>;
  openProjectFile(): Promise<OpenedProject | null>;
  /** Make the images of an opened project usable here. Null if cancelled. */
  prepareProject(project: ProjectFile): Promise<PreparedProject | null>;

  exportSkin(request: ExportRequest): Promise<ExportResult>;

  /** Ask before leaving while `hasUnsavedChanges` says so. */
  installCloseGuard(hasUnsavedChanges: () => boolean): Promise<void>;
  checkForUpdates(): Promise<void>;

  /** Keeps the current project across reloads. Browser only. */
  autosave?: {
    load(): Promise<AutosavedProject | null>;
    store(project: AutosavedProject): Promise<void>;
  };
}

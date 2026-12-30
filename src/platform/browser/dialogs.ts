// Questions asked from non-React code, shown by BrowserDialogs.tsx. The
// browser's own confirm()/prompt() are blocked in embedded pages.
import type { ConfirmOptions } from "../types";

export type DialogRequest =
  | {
      type: "confirm";
      options: ConfirmOptions;
      resolve: (confirmed: boolean) => void;
    }
  | {
      type: "saveAs";
      suggestedName: string;
      resolve: (name: string | null) => void;
    }
  | {
      /** Find images by path; resolves to image keys by path. */
      type: "missingImages";
      sources: string[];
      resolve: (found: Map<string, string> | null) => void;
    };

let current: DialogRequest | null = null;
const listeners = new Set<() => void>();

const setCurrent = (request: DialogRequest | null) => {
  current = request;
  listeners.forEach((listener) => listener());
};

export const getCurrentDialog = () => current;
export const subscribeToDialog = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const cancel = (request: DialogRequest) =>
  request.type === "confirm" ? request.resolve(false) : request.resolve(null);

/** Close the open dialog as cancelled. */
export function cancelDialog() {
  const request = current;
  setCurrent(null);
  if (request) cancel(request);
}

/** Show a dialog. One at a time: a new one cancels the old one. */
function show<T>(
  create: (resolve: (value: T) => void) => DialogRequest,
): Promise<T> {
  if (current) cancel(current);
  return new Promise<T>((resolve) => {
    setCurrent(create(resolve));
  });
}

/** Answer the open dialog and close it. */
export function answer(respond: () => void) {
  setCurrent(null);
  respond();
}

export const askConfirm = (options: ConfirmOptions) =>
  show<boolean>((resolve) => ({ type: "confirm", options, resolve }));

export const askSaveAs = (suggestedName: string) =>
  show<string | null>((resolve) => ({
    type: "saveAs",
    suggestedName,
    resolve,
  }));

export const askMissingImages = (sources: string[]) =>
  show<Map<string, string> | null>((resolve) => ({
    type: "missingImages",
    sources,
    resolve,
  }));

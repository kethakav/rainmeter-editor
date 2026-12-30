// File picking and downloads with plain web APIs.

export interface PickOptions {
  /** File type filter, ignored on touch devices (see below). */
  accept?: string;
  multiple?: boolean;
}

/** Let the user pick files. Resolves [] if cancelled. */
export function pickFiles({ accept, multiple }: PickOptions): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = multiple ?? false;
    // Phones grey out files whose extension they don't know (fonts, .rmproj),
    // so only image filters are used there. The content is checked anyway.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (accept && (!touch || accept.startsWith("image/"))) {
      input.accept = accept;
    }
    input.style.display = "none";
    document.body.append(input); // iOS needs it in the page.
    const finish = (files: File[]) => {
      input.remove();
      resolve(files);
    };
    input.addEventListener("change", () => finish([...(input.files ?? [])]));
    input.addEventListener("cancel", () => finish([]));
    input.click();
  });
}

export function download(
  data: BlobPart,
  fileName: string,
  type = "application/octet-stream",
) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const readBytes = async (file: Blob) =>
  new Uint8Array(await file.arrayBuffer());

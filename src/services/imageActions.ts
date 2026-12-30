// Image picking as user actions: failures end up in a toast.
import { toast } from "@/hooks/use-toast";
import { platform } from "@/platform";
import { layerManager } from "./LayerManager";

const reportFailure = (error: unknown) => {
  console.error("Could not use the image:", error);
  toast({
    title: "Could not use that image",
    description: error instanceof Error ? error.message : String(error),
    variant: "destructive",
  });
};

/** Pick another image for the selected image or rotator layer. */
export async function changeSelectedImage() {
  try {
    const source = await platform.pickImage();
    if (source) await layerManager.updateImageForSelectedLayer(source);
  } catch (error) {
    reportFailure(error);
  }
}

/** Add dropped image files as layers at a canvas position. */
export async function addDroppedImages(files: File[], x: number, y: number) {
  for (const file of files) {
    try {
      const source = await platform.importImageFile?.(file);
      if (source) await layerManager.addImageLayer(x, y, source);
    } catch (error) {
      reportFailure(error);
    }
  }
}

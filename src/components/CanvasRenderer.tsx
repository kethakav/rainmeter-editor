import React, { useEffect, useRef, useState } from "react";
import { MAX_ZOOM, MIN_ZOOM, Stage } from "@/canvas/Stage";
import { useEditor } from "@/hooks/use-editor";
import { platform } from "@/platform";
import { addDroppedImages } from "@/services/imageActions";
import {
  handleEditorShortcut,
  isTypingTarget,
} from "@/services/keyboardShortcuts";
import { layerManager } from "@/services/LayerManager";
import Toolbar from "./Toolbar";
import ZoomControl from "./ZoomControl";

const CanvasRenderer: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const [zoom, setZoom] = useState(1);
  const hasLayers = useEditor(() => layerManager.layers.length > 0);

  useEffect(() => {
    const wrapper = wrapperRef.current!;
    const stage = new Stage(canvasRef.current!, setZoom);
    stageRef.current = stage;

    // Fill the space between the sidebars, and show the whole skin on start.
    let isPlaced = false;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const { width, height } = contentRect;
      if (width === 0 || height === 0) return;
      stage.resize(width, height);
      if (!isPlaced) stage.showSkin({ maxZoom: 1 });
      isPlaced = true;
    });
    observer.observe(wrapper);

    const keyDown = (e: KeyboardEvent) => {
      if (handleEditorShortcut(e)) {
        e.preventDefault();
        return;
      }
      if (isTypingTarget(e)) return;
      // On a focused button, Space presses it.
      const onButton = (e.target as HTMLElement).closest?.("button, a");
      if (e.code === "Space" && !onButton) {
        e.preventDefault();
        stage.setSpaceHeld(true);
      }
      if (e.key === "0" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        stage.showSkin({ zoom: 1 });
      }
    };
    const keyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") stage.setSpaceHeld(false);
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);

    // Dropped image files become layers (browser version only: in the app
    // window, Tauri handles file drops itself).
    const drop = (e: DragEvent) => {
      const files = [...(e.dataTransfer?.files ?? [])];
      if (!platform.importImageFile || files.length === 0) return;
      e.preventDefault();
      const { x, y } = stage.toSkin(e);
      void addDroppedImages(files, x, y);
    };
    wrapper.addEventListener("drop", drop);

    return () => {
      observer.disconnect();
      stage.destroy();
      stageRef.current = null;
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      wrapper.removeEventListener("drop", drop);
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative bg-card h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        aria-label="Skin canvas. Layers are listed in the sidebar."
        className="absolute inset-0 h-full w-full"
      />
      {!hasLayers && (
        <p className="pointer-events-none absolute top-20 lg:top-6 inset-x-4 text-center text-sm text-muted-foreground">
          Pick a tool in the bar below, then click on the skin to add a layer.
        </p>
      )}
      {/* Tools and zoom share one bottom bar; on narrow windows the zoom
          controls wrap above the tools instead of covering them. */}
      <div className="absolute bottom-4 inset-x-4 z-50 flex flex-wrap-reverse items-center justify-center gap-2 pointer-events-none [&>*]:pointer-events-auto">
        <Toolbar />
        <ZoomControl
          zoom={zoom}
          onZoomChange={(value) => stageRef.current?.setZoom(value)}
          onResetZoom={() => stageRef.current?.showSkin({ zoom: 1 })}
          onZoomToFit={() => stageRef.current?.showSkin({})}
          min={MIN_ZOOM}
          max={MAX_ZOOM}
        />
      </div>
    </div>
  );
};

export default CanvasRenderer;

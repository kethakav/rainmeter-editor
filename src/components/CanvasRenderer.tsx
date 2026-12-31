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

/** Kept free around the bottom bars, together (px). */
const BARS_MARGIN = 42;

const CanvasRenderer: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const freeRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const [zoom, setZoom] = useState(1);
  const hasLayers = useEditor(() => layerManager.layers.length > 0);

  useEffect(() => {
    const wrapper = wrapperRef.current!;
    const stage = new Stage(canvasRef.current!, setZoom);
    stageRef.current = stage;

    // The canvas fills the window. The free part is what the floating panels
    // and bars don't cover; the whole skin is shown there on start.
    let isPlaced = false;
    const observer = new ResizeObserver(() => {
      const canvas = wrapper.getBoundingClientRect();
      const free = freeRef.current!.getBoundingClientRect();
      const bars = barsRef.current!.offsetHeight + BARS_MARGIN;
      if (canvas.width === 0 || canvas.height === 0) return;
      stage.resize(canvas.width, canvas.height, {
        x: free.left - canvas.left,
        y: free.top - canvas.top,
        w: free.width,
        h: free.height - bars,
      });
      if (!isPlaced) stage.showSkin({ maxZoom: 1 });
      isPlaced = true;
    });
    for (const element of [wrapper, freeRef.current!, barsRef.current!]) {
      observer.observe(element);
    }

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
    <main className="relative min-w-0 flex-1">
      {/* The text field for editing in place is added here too. */}
      <div
        ref={wrapperRef}
        className="fixed inset-0 z-0 overflow-hidden bg-background"
      >
        <canvas
          ref={canvasRef}
          aria-label="Skin canvas. Layers are listed in the sidebar."
          className="absolute inset-0 h-full w-full"
        />
      </div>
      {/* Between the panels, and below the buttons that small screens have at
          the top. Clicks go through it to the canvas. */}
      <div
        ref={freeRef}
        className="pointer-events-none absolute inset-x-0 bottom-0 top-[4.25rem] z-10 [container-type:inline-size] lg:top-0"
      >
        {!hasLayers && (
          <p className="absolute inset-x-4 top-3 text-center text-xs text-muted-foreground lg:top-6">
            Pick a tool in the bar below, then click on the skin to add a layer.
          </p>
        )}
        {/* With room: tools in the middle, zoom in the corner. Without: a pair
            in the middle, and on phones the zoom bar wraps above the tools. */}
        <div
          ref={barsRef}
          className="absolute inset-x-3 bottom-3 flex flex-wrap-reverse items-center justify-center gap-2 [&>*]:pointer-events-auto [@container(min-width:46rem)]:grid [@container(min-width:46rem)]:grid-cols-[1fr_auto_1fr]"
        >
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
    </main>
  );
};

export default CanvasRenderer;

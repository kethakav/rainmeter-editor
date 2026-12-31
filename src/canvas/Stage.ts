// The editing canvas: draws the skin and its layers, and turns pointer input
// into changes on LayerManager. No React and no drawing library.
import { drawMeter, Meter, meterFrame } from "@/meters";
import {
  bounds,
  Box,
  contains,
  corners,
  Frame,
  framePoint,
  Point,
} from "@/meters/frame";
import { alignFraction, cssFont, layoutText } from "@/meters/text";
import { dragCrop, drawUncropped } from "@/meters/image";
import { pivot } from "@/meters/rotator";
import { getImage, naturalSize } from "@/services/imageCache";
import { layerManager } from "@/services/LayerManager";
import type { LayerConfig } from "@/types/layers";
import {
  movePivot,
  placeHandles,
  PlacedHandle,
  resize,
  snap,
  SnapLines,
  turn,
} from "./handles";

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 5;

/** All in screen pixels. Fingers get more room than a mouse. */
const REACH = { mouse: 8, touch: 22 };
const SNAP_REACH = 5;
const DRAG_START = { mouse: 2, touch: 8 };

const BLUE = "#2173ce";
const PINK = "#e8308c";

type Drag =
  | { kind: "pan" }
  | { kind: "marquee"; base: readonly string[] }
  | { kind: "move"; layers: LayerConfig[]; box: Box; lines: SnapLines }
  | {
      kind: "handle";
      handle: PlacedHandle;
      layer: LayerConfig;
      frame: Frame;
      lines: SnapLines;
    }
  /** Without a handle: the picture behind the crop. */
  | {
      kind: "crop";
      handle: { fx: number; fy: number } | null;
      layer: LayerConfig;
    };

export class Stage {
  private ctx: CanvasRenderingContext2D;
  private view = { zoom: 1, x: 0, y: 0 };
  private size = { width: 0, height: 0 };
  /** The part of the canvas that panels and bars leave free. */
  private free: Box = { x: 0, y: 0, w: 0, h: 0 };
  private frameRequest = 0;
  /** Held pointers by ID, where they were last (screen). */
  private pointers = new Map<number, Point>();
  private drag: Drag | null = null;
  /** Where the drag started, on screen and in the skin. */
  private start: { screen: Point; skin: Point } | null = null;
  private moved = false;
  private guides: { x: number | null; y: number | null } = { x: null, y: null };
  private marquee: Box | null = null;
  private spaceHeld = false;
  private textField: HTMLTextAreaElement | null = null;
  private cleanup: (() => void)[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private onZoom: (zoom: number) => void,
  ) {
    this.ctx = canvas.getContext("2d")!;
    canvas.style.touchAction = "none";
    this.cleanup.push(layerManager.subscribe(() => this.requestDraw()));
    this.listen("pointerdown", this.pointerDown);
    this.listen("pointermove", this.pointerMove);
    this.listen("pointerup", this.pointerUp);
    this.listen("pointercancel", this.pointerUp);
    this.listen("wheel", this.wheel, { passive: false });
    this.listen("dblclick", (e) => this.doubleClick(this.toSkin(e)));
    // Middle-click would start the browser's own scrolling.
    this.listen("mousedown", (e) => e.button === 1 && e.preventDefault());
  }

  private listen<K extends keyof HTMLElementEventMap>(
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ) {
    this.canvas.addEventListener(type, handler, options);
    this.cleanup.push(() =>
      this.canvas.removeEventListener(type, handler, options),
    );
  }

  destroy() {
    cancelAnimationFrame(this.frameRequest);
    this.textField?.remove();
    this.cleanup.forEach((undo) => undo());
  }

  // View =====================================================================

  /** `free` is the part that isn't covered by the panels floating over it. */
  resize(width: number, height: number, free: Box) {
    this.free = free;
    if (width === this.size.width && height === this.size.height) return;
    this.size = { width, height };
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.draw(); // Resizing clears the canvas: don't wait for the next frame.
  }

  private setView(zoom: number, x: number, y: number) {
    this.finishTextEdit();
    this.view = { zoom, x, y };
    this.onZoom(zoom);
    this.requestDraw();
  }

  private panBy(dx: number, dy: number) {
    this.setView(this.view.zoom, this.view.x + dx, this.view.y + dy);
  }

  /** Zoom and keep a screen point (default: the free part's middle) in place. */
  setZoom(
    zoom: number,
    at: Point = {
      x: this.free.x + this.free.w / 2,
      y: this.free.y + this.free.h / 2,
    },
  ) {
    const next = Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM);
    const by = next / this.view.zoom;
    this.setView(
      next,
      at.x - (at.x - this.view.x) * by,
      at.y - (at.y - this.view.y) * by,
    );
  }

  /** Center the skin at a zoom level, or as large as fits up to `maxZoom`. */
  showSkin({ zoom, maxZoom = MAX_ZOOM }: { zoom?: number; maxZoom?: number }) {
    const { width, height } = layerManager.skin;
    const { x, y, w, h } = this.free;
    if (w <= 0 || h <= 0) return;
    const fit = Math.min(w / width, h / height) * 0.85;
    const next = zoom ?? Math.min(Math.max(fit, MIN_ZOOM), maxZoom);
    this.setView(next, x + (w - width * next) / 2, y + (h - height * next) / 2);
  }

  private screenPoint(e: { clientX: number; clientY: number }): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  /** Page position (e.g. of an event) in skin coordinates. */
  toSkin(e: { clientX: number; clientY: number }): Point {
    const p = this.screenPoint(e);
    return {
      x: (p.x - this.view.x) / this.view.zoom,
      y: (p.y - this.view.y) / this.view.zoom,
    };
  }

  setSpaceHeld(held: boolean) {
    this.spaceHeld = held;
    this.canvas.style.cursor = held ? "grab" : "";
  }

  // Drawing ==================================================================

  private requestDraw() {
    if (this.frameRequest) return;
    this.frameRequest = requestAnimationFrame(() => {
      this.frameRequest = 0;
      this.draw();
    });
  }

  private frameOf(meter: Meter): Frame {
    return meterFrame(this.ctx, meter);
  }

  private draw() {
    const { ctx, view, canvas } = this;
    const ratio = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const zoom = view.zoom * ratio;
    ctx.setTransform(zoom, 0, 0, zoom, view.x * ratio, view.y * ratio);

    this.drawSkin();
    for (const layer of layerManager.layers) {
      if (layer.visible) this.drawLayer(layer);
    }
    this.drawSelection();
  }

  private drawSkin() {
    const { ctx } = this;
    const { width, height, fill } = layerManager.skin;
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#838383";
    ctx.font = "18px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Skin Background", width / 2, height / 2);
    ctx.lineWidth = 1 / this.view.zoom;
    ctx.strokeStyle = "#838383";
    ctx.setLineDash([5 / this.view.zoom, 5 / this.view.zoom]);
    ctx.strokeRect(0, 0, width, height);
    ctx.setLineDash([]);
  }

  private drawLayer({ meter, imageSrc, id }: LayerConfig) {
    // The text field shows the text while it is being edited.
    if (this.textField?.dataset.layer === id) return;
    const image = imageSrc ? getImage(imageSrc) : undefined;
    if (image && meter.type === "image" && this.cropping?.id === id) {
      drawUncropped(this.ctx, meter, image);
    }
    drawMeter(this.ctx, meter, image);
    if (imageSrc && !image) this.outline(this.frameOf(meter), "#c2334d");
  }

  private get cropping() {
    return layerManager.getCroppingLayer();
  }

  private get isCropping() {
    return this.cropping !== null;
  }

  private outline(frame: Frame, color: string) {
    const { ctx } = this;
    ctx.beginPath();
    corners(frame).forEach((p, i) =>
      i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y),
    );
    ctx.closePath();
    ctx.lineWidth = 1.5 / this.view.zoom;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  private drawSelection() {
    const { ctx } = this;
    const px = 1 / this.view.zoom;
    const selected = layerManager.getSelectedLayers();
    if (!this.textField) {
      for (const { meter, visible } of selected) {
        if (visible) this.outline(this.frameOf(meter), BLUE);
      }
      const only = layerManager.getSelectedLayer();
      if (only?.visible) this.drawHandles(only);
    }

    const { width, height } = layerManager.skin;
    ctx.lineWidth = px;
    ctx.strokeStyle = PINK;
    ctx.beginPath();
    if (this.guides.x !== null) {
      ctx.moveTo(this.guides.x, -20 * px);
      ctx.lineTo(this.guides.x, height + 20 * px);
    }
    if (this.guides.y !== null) {
      ctx.moveTo(-20 * px, this.guides.y);
      ctx.lineTo(width + 20 * px, this.guides.y);
    }
    ctx.stroke();

    if (this.marquee) {
      const { x, y, w, h } = this.marquee;
      ctx.fillStyle = "rgba(33,115,206,0.12)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = BLUE;
      ctx.strokeRect(x, y, w, h);
    }
  }

  private drawHandles({ meter, locked }: LayerConfig) {
    const { ctx } = this;
    const px = 1 / this.view.zoom;
    if (meter.type === "rotator") {
      // The range it turns through, from the top like a clock.
      const p = pivot(meter);
      const from = ((meter.startAngle - 90) * Math.PI) / 180;
      const by = (meter.rotationAngle * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 40, from, from + by, by < 0);
      ctx.lineWidth = 25;
      ctx.strokeStyle = "rgba(0,255,0,0.4)";
      ctx.stroke();
    }
    if (locked) return;
    const frame = this.frameOf(meter);
    ctx.lineWidth = 1.5 * px;
    ctx.strokeStyle = BLUE;
    for (const handle of placeHandles(
      meter,
      frame,
      this.view.zoom,
      this.isCropping,
    )) {
      const { x, y } = handle.at;
      ctx.beginPath();
      if (handle.kind === "turn") {
        const top = framePoint(frame, 0.5, 0);
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
      }
      if (handle.kind === "size")
        ctx.rect(x - 4 * px, y - 4 * px, 8 * px, 8 * px);
      else ctx.arc(x, y, 5.5 * px, 0, 2 * Math.PI);
      ctx.fillStyle = handle.kind === "pivot" ? PINK : "#ffffff";
      ctx.fill();
      ctx.stroke();
    }
  }

  // Finding things under the pointer =========================================

  private layerAt(point: Point, touch: boolean): LayerConfig | undefined {
    const slack = (touch ? 8 : 2) / this.view.zoom;
    return [...layerManager.layers]
      .reverse()
      .find(({ visible, locked, meter }) => {
        if (!visible || locked) return false;
        // Thick lines can be picked anywhere on their stroke.
        const stroke = meter.type === "shape" ? meter.strokeWidth / 2 : 0;
        return contains(this.frameOf(meter), point, stroke + slack);
      });
  }

  private handleAt(point: Point, touch: boolean) {
    const layer = layerManager.getSelectedLayer();
    if (!layer || layer.locked || !layer.visible) return null;
    const frame = this.frameOf(layer.meter);
    let reach = (touch ? REACH.touch : REACH.mouse) / this.view.zoom;
    let handle: PlacedHandle | null = null;
    for (const h of placeHandles(
      layer.meter,
      frame,
      this.view.zoom,
      this.isCropping,
    )) {
      const distance = Math.hypot(h.at.x - point.x, h.at.y - point.y);
      if (distance > reach) continue;
      reach = distance;
      handle = h;
    }
    return handle && { handle, layer, frame };
  }

  private snapLines(moving: string[]): SnapLines {
    const { width, height } = layerManager.skin;
    const lines: SnapLines = {
      x: [0, width / 2, width],
      y: [0, height / 2, height],
    };
    for (const layer of layerManager.layers) {
      if (!layer.visible || moving.includes(layer.id)) continue;
      const { x, y, w, h } = bounds(this.frameOf(layer.meter));
      lines.x.push(x, x + w / 2, x + w);
      lines.y.push(y, y + h / 2, y + h);
    }
    return lines;
  }

  // Pointer input ============================================================

  private pointerDown = (e: PointerEvent) => {
    this.finishTextEdit();
    // Leave a panel's field, so its value is applied and shortcuts work.
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, this.screenPoint(e));
    if (this.pointers.size > 1) {
      // Two fingers move the view; stop what the first one was doing.
      this.endDrag();
      return;
    }
    const touch = e.pointerType === "touch";
    const point = this.toSkin(e);
    this.start = { screen: this.screenPoint(e), skin: point };
    this.moved = false;

    if (e.button === 1 || (e.button === 0 && this.spaceHeld)) {
      this.drag = { kind: "pan" };
      this.canvas.style.cursor = "grabbing";
      return;
    }
    if (e.button !== 0) return;
    if (layerManager.activeTool !== "select") {
      layerManager.addLayerWithMouse(point.x, point.y);
      return;
    }

    const grip = this.handleAt(point, touch);
    const cropped = this.cropping;
    if (cropped) {
      const handle = grip?.handle.kind === "size" ? grip.handle : null;
      if (handle || contains(this.frameOf(cropped.meter), point)) {
        this.drag = { kind: "crop", handle, layer: cropped };
        return;
      }
      // Clicking anywhere else finishes the crop and works as usual.
      layerManager.setCropping(false);
    } else if (grip) {
      const lines = this.snapLines([grip.layer.id]);
      this.drag = { kind: "handle", ...grip, lines };
      return;
    }

    const add = e.shiftKey || e.ctrlKey || e.metaKey;
    const layer = this.layerAt(point, touch);
    const { selectedIds } = layerManager;
    if (!layer) {
      if (!add) layerManager.select([]);
      this.drag = touch
        ? { kind: "pan" }
        : { kind: "marquee", base: add ? selectedIds : [] };
      return;
    }
    if (add) {
      const isSelected = selectedIds.includes(layer.id);
      layerManager.select(
        isSelected
          ? selectedIds.filter((id) => id !== layer.id)
          : [...selectedIds, layer.id],
      );
      if (isSelected) return;
    } else if (!selectedIds.includes(layer.id)) {
      layerManager.select([layer.id]);
    }
    this.startMove();
  };

  private startMove() {
    const layers = layerManager.getSelectedLayers().filter((l) => !l.locked);
    if (layers.length === 0) return;
    const boxes = layers.map((l) => bounds(this.frameOf(l.meter)));
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    const box = {
      x,
      y,
      w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
      h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
    };
    const lines = this.snapLines(layers.map((l) => l.id));
    this.drag = { kind: "move", layers, box, lines };
  }

  private pointerMove = (e: PointerEvent) => {
    const screen = this.screenPoint(e);
    const last = this.pointers.get(e.pointerId);
    if (!last) return this.hover(e);
    if (this.pointers.size === 2) this.pinch(e.pointerId, screen);
    this.pointers.set(e.pointerId, screen);
    if (this.pointers.size > 1 || !this.drag || !this.start) return;

    if (this.drag.kind === "pan") {
      this.panBy(screen.x - last.x, screen.y - last.y);
      return;
    }
    if (!this.moved) {
      const from = this.start.screen;
      const slop = DRAG_START[e.pointerType === "touch" ? "touch" : "mouse"];
      if (Math.hypot(screen.x - from.x, screen.y - from.y) < slop) return;
      this.moved = true;
    }
    const point = this.toSkin(e);
    if (this.drag.kind === "marquee") this.dragMarquee(this.drag.base, point);
    else if (this.drag.kind === "crop") this.dragCropTo(this.drag, point);
    else if (this.drag.kind === "move") this.dragLayers(this.drag, point, e);
    else this.dragHandle(this.drag, point, e);
    this.requestDraw();
  };

  private pinch(id: number, to: Point) {
    const from = this.pointers.get(id)!;
    const other = [...this.pointers].find(([key]) => key !== id)![1];
    const distance = (p: Point) => Math.hypot(p.x - other.x, p.y - other.y);
    const middle = { x: (to.x + other.x) / 2, y: (to.y + other.y) / 2 };
    this.panBy((to.x - from.x) / 2, (to.y - from.y) / 2);
    if (distance(from) > 0) {
      this.setZoom((this.view.zoom * distance(to)) / distance(from), middle);
    }
  }

  private dragMarquee(base: readonly string[], to: Point) {
    const from = this.start!.skin;
    const box = {
      x: Math.min(from.x, to.x),
      y: Math.min(from.y, to.y),
      w: Math.abs(to.x - from.x),
      h: Math.abs(to.y - from.y),
    };
    this.marquee = box;
    const inside = layerManager.layers.filter((layer) => {
      if (!layer.visible || layer.locked) return false;
      const b = bounds(this.frameOf(layer.meter));
      return (
        b.x <= box.x + box.w &&
        b.x + b.w >= box.x &&
        b.y <= box.y + box.h &&
        b.y + b.h >= box.y
      );
    });
    layerManager.select([...new Set([...base, ...inside.map((l) => l.id)])]);
  }

  private dragLayers(
    { layers, box, lines }: Extract<Drag, { kind: "move" }>,
    to: Point,
    e: PointerEvent,
  ) {
    const from = this.start!.skin;
    let dx = to.x - from.x;
    let dy = to.y - from.y;
    // Shift keeps the move on one axis; Alt turns snapping off.
    if (e.shiftKey) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    const reach = e.altKey ? -1 : SNAP_REACH / this.view.zoom;
    const { x, y, w, h } = box;
    const sx = snap([x + dx, x + w / 2 + dx, x + w + dx], lines.x, reach);
    const sy = snap([y + dy, y + h / 2 + dy, y + h + dy], lines.y, reach);
    this.guides = { x: sx.line, y: sy.line };
    // One whole-pixel move for all, so they keep their distances.
    dx = Math.round(dx + sx.by);
    dy = Math.round(dy + sy.by);
    for (const { id, meter } of layers) {
      const next = { x: meter.x + dx, y: meter.y + dy };
      layerManager.updateMeter(id, next);
    }
  }

  private dragCropTo(
    { handle, layer }: Extract<Drag, { kind: "crop" }>,
    to: Point,
  ) {
    const image = getImage(layer.imageSrc);
    if (!image || layer.meter.type !== "image") return;
    const from = this.start!.skin;
    const by = { x: to.x - from.x, y: to.y - from.y };
    const next = dragCrop(layer.meter, naturalSize(image), handle, by);
    layerManager.updateMeter(layer.id, next);
  }

  private dragHandle(
    { handle, layer, frame, lines }: Extract<Drag, { kind: "handle" }>,
    to: Point,
    e: PointerEvent,
  ) {
    const { meter, id } = layer;
    const from = this.start!.skin;
    if (handle.kind === "pivot") {
      if (meter.type !== "rotator") return;
      const at = pivot(meter);
      const next = { x: at.x + to.x - from.x, y: at.y + to.y - from.y };
      layerManager.updateMeter(id, movePivot(meter, next));
      return;
    }
    if (handle.kind === "turn") {
      layerManager.updateMeter(
        id,
        turn(frame, from, to, e.shiftKey ? 15 : 1, meter),
      );
      return;
    }
    if (meter.type === "text" || meter.type === "rotator") return;
    const by = { x: to.x - from.x, y: to.y - from.y };
    this.guides = { x: null, y: null };
    if (frame.angle === 0 && !e.altKey) {
      const reach = SNAP_REACH / this.view.zoom;
      const { at, fx, fy } = handle;
      if (fx !== 0.5) {
        const s = snap([at.x + by.x], lines.x, reach);
        by.x += s.by;
        this.guides.x = s.line;
      }
      if (fy !== 0.5) {
        const s = snap([at.y + by.y], lines.y, reach);
        by.y += s.by;
        this.guides.y = s.line;
      }
    }
    // Pictures keep their proportions unless Shift is held; others the reverse.
    const keepRatio = (meter.type === "image") !== e.shiftKey;
    const next = resize(meter, frame, handle, by, { keepRatio });
    layerManager.updateMeter(id, next);
  }

  private pointerUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.endDrag();
  };

  private endDrag() {
    this.drag = null;
    this.start = null;
    this.marquee = null;
    this.guides = { x: null, y: null };
    this.canvas.style.cursor = this.spaceHeld ? "grab" : "";
    this.requestDraw();
  }

  private hover(e: PointerEvent) {
    if (e.pointerType === "touch" || this.spaceHeld) return;
    const point = this.toSkin(e);
    let cursor = "";
    if (layerManager.activeTool !== "select") cursor = "crosshair";
    else {
      const grip = this.handleAt(point, false);
      if (grip?.handle.kind === "size") {
        const { fx, fy } = grip.handle;
        // Direction of the handle on screen, in steps of 45 degrees.
        const base = (Math.atan2(fy - 0.5, fx - 0.5) * 180) / Math.PI;
        const step = Math.round((base + grip.frame.angle) / 45);
        const names = ["ew", "nwse", "ns", "nesw"];
        cursor = `${names[((step % 4) + 4) % 4]}-resize`;
      } else if (grip) cursor = grip.handle.kind === "turn" ? "grab" : "move";
      else if (this.layerAt(point, false)) cursor = "move";
    }
    this.canvas.style.cursor = cursor;
  }

  private wheel = (e: WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      this.setZoom(this.view.zoom * 0.999 ** e.deltaY, this.screenPoint(e));
    } else this.panBy(-e.deltaX, -e.deltaY);
  };

  // Text editing =============================================================

  /** Edit what was double-clicked: text, or the crop of a picture. */
  private doubleClick(point: Point) {
    const layer = this.layerAt(point, false);
    if (layer?.type === "image" && getImage(layer.imageSrc)) {
      const wasCropping = this.isCropping;
      layerManager.select([layer.id]);
      layerManager.setCropping(!wasCropping);
    } else this.editTextAt(point);
  }

  /** Edit text in place, with an ordinary text field over it. */
  private editTextAt(point: Point) {
    const layer = this.layerAt(point, false);
    // Text from a measure is a sample; only its measure can be changed.
    if (layer?.meter.type !== "text" || layer.measure !== "custom-text") return;
    const { id, meter } = layer;
    layerManager.select([id]);
    const { zoom, x, y } = this.view;
    const field = document.createElement("textarea");
    field.dataset.layer = id;
    field.value = meter.text;
    field.setAttribute("aria-label", "Edit text");
    field.spellcheck = false;
    field.wrap = "off";
    const { lineHeight } = layoutText(this.ctx, meter);
    Object.assign(field.style, {
      position: "absolute",
      left: `${x + meter.x * zoom}px`,
      top: `${y + meter.y * zoom}px`,
      transformOrigin: "0 0",
      // The last step puts the text's start, middle or end on X.
      transform: `rotate(${meter.angle}deg) scale(${zoom}) translateX(${-100 * alignFraction(meter.align)}%)`,
      textAlign: meter.align,
      font: cssFont(meter),
      lineHeight: `${lineHeight}px`,
      color: meter.color,
      opacity: String(meter.opacity),
      caretColor: BLUE,
      background: "transparent",
      border: "0",
      padding: "0",
      margin: "0",
      outline: `${1.5 / zoom}px solid ${BLUE}`,
      overflow: "hidden",
      resize: "none",
      zIndex: "40",
    });
    const fit = () => {
      const { w, h } = layoutText(this.ctx, { ...meter, text: field.value });
      field.style.width = `${w + meter.fontSize / 2}px`;
      field.style.height = `${h}px`;
    };
    fit();
    field.addEventListener("input", () => {
      fit();
      layerManager.updateMeter(id, { text: field.value });
    });
    field.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      this.finishTextEdit();
    });
    field.addEventListener("blur", () => this.finishTextEdit());
    this.canvas.parentElement!.append(field);
    this.textField = field;
    field.focus();
    field.select();
    this.requestDraw();
  }

  private finishTextEdit() {
    const field = this.textField;
    if (!field) return;
    this.textField = null; // First: removing the field fires blur.
    field.remove();
    this.requestDraw();
  }
}

// LayerManager.ts
// Source of truth for the editor: the skin, the layers, what is selected and
// the active tool. Plain data; src/canvas/Stage.ts draws and edits it.
import { arrayMove } from "@dnd-kit/sortable";
import type { Meter } from "@/meters";
import { newBar } from "@/meters/bar";
import { isCropped, newImage, shownSize } from "@/meters/image";
import { newRotator } from "@/meters/rotator";
import { newShape } from "@/meters/shape";
import { newText } from "@/meters/text";
import { platform } from "@/platform";
import { LayerConfig, LayerType, ShapeSubType, Skin } from "@/types/layers";
import { getImage, loadImage, naturalSize } from "./imageCache";
import {
  ProjectFile,
  projectFontFamilies,
  serializeProject,
} from "./ProjectSerializer";
import { automaticNumber, copyName, typeLabel } from "./layerNames";
import { sampleText } from "./sampleText";
import { defaultTextFont, SingleFontLoad } from "./singleFontLoad";

type Listener = () => void;

const DEFAULT_MEASURES: Partial<Record<LayerType, string>> = {
  [LayerType.TEXT]: "custom-text",
  [LayerType.ROTATOR]: "rotator-time-second",
  [LayerType.BAR]: "bar-cpu",
};

/** A set of listeners. `subscribe` returns the unsubscribe function. */
function createSignal() {
  const listeners = new Set<Listener>();
  return {
    emit: () => listeners.forEach((listener) => listener()),
    subscribe: (listener: Listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

class LayerManager {
  private static instance: LayerManager | null = null;

  /** Bottom to top. */
  public layers: LayerConfig[] = [];
  public skin: Skin = { width: 400, height: 300, fill: "#ffffff" };
  public selectedIds: readonly string[] = [];
  public activeTool: string = "select";
  public shapeSubType: ShapeSubType = "rect";

  private layerCounts = this.zeroCounts();

  private changes = createSignal();
  private listChanges = createSignal();
  private toolChanges = createSignal();
  private projectResets = createSignal();

  private constructor() {}

  public static getInstance(): LayerManager {
    LayerManager.instance ??= new LayerManager();
    return LayerManager.instance;
  }

  // Listeners ================================================================

  /** Anything visible changed: a layer, the skin or the selection. */
  public subscribe = this.changes.subscribe;
  /** Layers were added, removed, reordered or replaced. */
  public subscribeToLayerChanges = this.listChanges.subscribe;
  public subscribeToToolChanges = this.toolChanges.subscribe;
  /** The editor started a new project or opened one (not on undo). */
  public subscribeToProjectReset = this.projectResets.subscribe;

  private notifyLayerChange() {
    this.listChanges.emit();
    this.changes.emit();
  }

  /** Redraw, e.g. after a font loaded. */
  public refresh() {
    this.changes.emit();
  }

  // Tools ====================================================================

  setActiveTool(tool: string) {
    if (tool !== "select") this.setCropping(false);
    this.activeTool = tool;
    this.toolChanges.emit();
  }

  setShapeSubType(subType: ShapeSubType) {
    this.shapeSubType = subType;
  }

  /** Use the active tool at a point of the skin. */
  addLayerWithMouse(x: number, y: number) {
    const tool = this.activeTool;
    this.setActiveTool("select");
    if (tool === "text") void this.addTextLayer("Hello There!", x, y);
    if (tool === "image") void this.addImageLayer(x, y);
    if (tool === "rotator") void this.addRotatorLayer(x, y);
    if (tool === "bar") this.addBarLayer(x, y);
    if (tool === "shape") this.addShapeLayer(this.shapeSubType, x, y);
  }

  // Adding ===================================================================

  /** Put a new layer on top and select it. */
  private addLayer(meter: Meter, imageSrc = "") {
    const type = meter.type as LayerType;
    this.layerCounts[type] += 1;
    const layer: LayerConfig = {
      id: newLayerId(),
      type,
      name: `${typeLabel(meter)}${this.layerCounts[type]}`,
      visible: true,
      locked: false,
      measure: DEFAULT_MEASURES[type] ?? "",
      imageSrc,
      meter,
    };
    this.layers = [...this.layers, layer];
    this.selectedIds = [layer.id];
    this.notifyLayerChange();
  }

  async addTextLayer(text: string, x: number, y: number) {
    const font = await defaultTextFont();
    await SingleFontLoad(font);
    this.addLayer(newText(x, y, text, font));
  }

  /** Add an image layer; without `source`, the placeholder image. */
  async addImageLayer(x: number, y: number, source?: string) {
    try {
      const imageSrc =
        source ?? (await platform.bundledImage("image-placeholder.png"));
      const image = await loadImage(imageSrc);
      this.addLayer(newImage({ x, y }, naturalSize(image)), imageSrc);
    } catch (error) {
      console.error("Error loading image:", error);
    }
  }

  /** Add a rotator and, below it, an image layer with a dial. */
  async addRotatorLayer(x: number, y: number) {
    try {
      const [needleSrc, dialSrc] = await Promise.all(
        ["Needle.png", "RotatorBackground2.png"].map((name) =>
          platform.bundledImage(name),
        ),
      );
      const [needle, dial] = await Promise.all([
        loadImage(needleSrc),
        loadImage(dialSrc),
      ]);
      this.addLayer(newImage({ x, y }, naturalSize(dial)), dialSrc);
      this.addLayer(newRotator({ x, y }, naturalSize(needle)), needleSrc);
    } catch (error) {
      console.error("Error loading image:", error);
    }
  }

  addBarLayer(x: number, y: number) {
    this.addLayer(newBar(x, y));
  }

  addShapeLayer(shape: ShapeSubType, x: number, y: number) {
    this.addLayer(newShape(shape, { x, y }));
  }

  // Changing =================================================================

  public getLayer(id: string | undefined) {
    return this.layers.find((layer) => layer.id === id);
  }

  private updateLayer(id: string, change: Partial<LayerConfig>) {
    this.layers = this.layers.map((layer) =>
      layer.id === id ? { ...layer, ...change } : layer,
    );
    this.changes.emit();
  }

  /** Change some of a layer's data. `values` must fit its meter type. */
  public updateMeter(id: string, values: Partial<Meter>) {
    const layer = this.getLayer(id);
    if (!layer) return;
    this.updateLayer(id, { meter: { ...layer.meter, ...values } as Meter });
  }

  public updateSkin(values: Partial<Skin>) {
    this.skin = { ...this.skin, ...values };
    this.changes.emit();
  }

  public setMeasure(id: string, measure: string) {
    const layer = this.getLayer(id);
    if (!layer) return;
    const text = sampleText(measure);
    const meter =
      layer.meter.type === "text" && text !== undefined
        ? { ...layer.meter, text }
        : layer.meter;
    this.updateLayer(id, { measure, meter });
  }

  /** Change the picture of the selected image or rotator layer. */
  public async updateImageForSelectedLayer(imageSrc: string) {
    const [id] = this.selectedIds;
    const image = await loadImage(imageSrc);
    const layer = this.getLayer(id);
    if (!layer) return;
    const { width, height } = naturalSize(image);
    const { meter } = layer;
    if (meter.type === "rotator") {
      const values = { w: width, h: height, offsetX: 0, offsetY: 0 };
      const at = keepMiddle(meter, width, height);
      this.updateLayer(id, { imageSrc, meter: { ...meter, ...values, ...at } });
    } else if (meter.type === "image") {
      // Keep the scale the old picture was shown at.
      const old = getImage(layer.imageSrc);
      const shown = old && shownSize(meter, naturalSize(old));
      const w = width * (shown ? meter.w / shown.width : 1);
      const h = height * (shown ? meter.h / shown.height : 1);
      const values = { w, h, cropX: 0, cropY: 0, cropW: 0, cropH: 0 };
      const at = keepMiddle(meter, w, h);
      this.updateLayer(id, { imageSrc, meter: { ...meter, ...values, ...at } });
    }
    // An undo step: picking a file ends with no pointer or key event here.
    this.listChanges.emit();
  }

  public nudgeSelectedLayers(dx: number, dy: number): void {
    for (const { id, meter, locked } of this.getSelectedLayers()) {
      if (locked) continue;
      this.updateMeter(id, { x: meter.x + dx, y: meter.y + dy });
    }
  }

  removeLayer(id: string): void {
    this.removeLayers([id]);
  }

  /** Locked layers stay; their delete button in the layer list still works. */
  public removeSelectedLayers(): void {
    const unlocked = this.getSelectedLayers().filter((l) => !l.locked);
    this.removeLayers(unlocked.map((l) => l.id));
  }

  private removeLayers(ids: readonly string[]) {
    this.layers = this.layers.filter((layer) => !ids.includes(layer.id));
    this.selectedIds = this.selectedIds.filter((id) => !ids.includes(id));
    this.notifyLayerChange();
  }

  public moveLayer(id: string, direction: "up" | "down") {
    const from = this.layers.findIndex((layer) => layer.id === id);
    const to = from + (direction === "up" ? -1 : 1);
    if (from === -1 || to < 0 || to >= this.layers.length) return;
    this.layers = arrayMove(this.layers, from, to);
    this.notifyLayerChange();
  }

  /** Set the order of all layers, bottom to top. */
  public reorderLayers(ids: string[]): void {
    this.layers = ids.flatMap((id) => this.getLayer(id) ?? []);
    this.notifyLayerChange();
  }

  /** An empty name keeps the old one. */
  public renameLayer(id: string, name: string): void {
    const trimmed = name.trim();
    if (trimmed) this.updateLayer(id, { name: trimmed });
  }

  /** Copy layers, each right above its original, and select the copies. */
  public duplicateLayers(ids: readonly string[]): void {
    const names = this.layers.map((layer) => layer.name);
    const copies: string[] = [];
    this.layers = this.layers.flatMap((layer) => {
      if (!ids.includes(layer.id)) return [layer];
      const { meter, type } = layer;
      let name: string;
      if (automaticNumber(layer.name, meter) !== null) {
        this.layerCounts[type] += 1;
        name = `${typeLabel(meter)}${this.layerCounts[type]}`;
      } else name = copyName(layer.name, names);
      names.push(name);
      const copy: LayerConfig = {
        ...layer,
        id: newLayerId(),
        name,
        visible: true,
        locked: false,
        meter: { ...meter, x: meter.x + 10, y: meter.y + 10 },
      };
      copies.push(copy.id);
      return [layer, copy];
    });
    if (copies.length === 0) return;
    this.selectedIds = copies;
    this.notifyLayerChange();
  }

  toggleLayerVisibility(id: string): void {
    const layer = this.getLayer(id);
    if (layer) this.updateLayer(id, { visible: !layer.visible });
  }

  toggleLayerLock(id: string): void {
    if (id === this.croppingId) this.croppingId = null;
    const layer = this.getLayer(id);
    if (layer) this.updateLayer(id, { locked: !layer.locked });
  }

  // Selection ================================================================

  public select(ids: readonly string[]) {
    if (
      ids.length === this.selectedIds.length &&
      ids.every((id, i) => id === this.selectedIds[i])
    ) {
      return;
    }
    this.selectedIds = [...ids];
    this.croppingId = null;
    this.changes.emit();
  }

  private croppingId: string | null = null;

  /** The selected image layer while its crop is being edited on the canvas. */
  public getCroppingLayer(): LayerConfig | null {
    const layer = this.getSelectedLayer();
    return layer && layer.id === this.croppingId ? layer : null;
  }

  /** Start or stop editing the crop of the selected image layer. */
  public setCropping(on: boolean) {
    const layer = this.getSelectedLayer();
    const canCrop = layer?.type === LayerType.IMAGE && !layer.locked;
    const id = on && canCrop ? layer.id : null;
    if (id === this.croppingId) return;
    this.croppingId = id;
    this.changes.emit();
  }

  public selectLayer(id: string): void {
    this.select([id]);
  }

  public getSelectedLayers(): LayerConfig[] {
    return this.layers.filter((layer) => this.selectedIds.includes(layer.id));
  }

  /** The selected layer if exactly one is selected. */
  public getSelectedLayer(): LayerConfig | null {
    if (this.selectedIds.length !== 1) return null;
    return this.getLayer(this.selectedIds[0]) ?? null;
  }

  // Project save/load ========================================================

  /** JSON of the last saved/loaded state. */
  private savedSnapshot: string = JSON.stringify(this.getProjectSnapshot());

  /** The empty project the editor starts with, for "New Project". */
  public readonly blankProject: ProjectFile = this.getProjectSnapshot();

  public getProjectSnapshot(): ProjectFile {
    return serializeProject({ layers: this.layers, skin: this.skin });
  }

  /** Record the current (or given) state as saved. */
  public markSaved(snapshot: ProjectFile = this.getProjectSnapshot()) {
    this.savedSnapshot = JSON.stringify(snapshot);
  }

  /** True if the project differs from the last save/load. */
  public hasUnsavedChanges(): boolean {
    return !this.isSavedState(JSON.stringify(this.getProjectSnapshot()));
  }

  /** True if `json` (of a project snapshot) is the last saved/loaded state. */
  public isSavedState(json: string): boolean {
    return json === this.savedSnapshot;
  }

  /** Replace the current project. */
  public async loadProject(
    project: ProjectFile,
    {
      // Undo/redo restore a state of the same project: keep the saved baseline
      // (so unsaved-changes checks stay right), the history and the selection.
      isUndoStep = false,
      // The project isn't in a file as it is now (e.g. restored autosave):
      // it counts as unsaved until the next save.
      unsaved = false,
    }: { isUndoStep?: boolean; unsaved?: boolean } = {},
  ) {
    await Promise.all([
      ...projectFontFamilies(project).map((font) => SingleFontLoad(font)),
      ...project.layers.map(async ({ imageSrc, meter }) => {
        if (meter.type !== "image" && meter.type !== "rotator") return;
        // For a stand-in; a cropped picture was at least this large.
        const size =
          meter.type === "image" && isCropped(meter)
            ? {
                width: meter.cropX + meter.cropW,
                height: meter.cropY + meter.cropH,
              }
            : { width: meter.w, height: meter.h };
        // A missing picture shows as an outline; its path is kept.
        await loadImage(imageSrc, size).catch((error) =>
          console.warn(`Could not load the image ${imageSrc}:`, error),
        );
      }),
    ]);

    const { layers, skin } = serializeProject(project); // Detached copy.
    this.layers = layers.map(withCurrentSample);
    this.skin = skin;
    this.selectedIds = isUndoStep
      ? this.selectedIds.filter((id) => this.getLayer(id))
      : [];
    this.syncLayerCounts();
    this.notifyLayerChange();
    if (!isUndoStep) {
      if (unsaved) this.savedSnapshot = "";
      else this.markSaved();
      this.projectResets.emit();
    }
  }

  private zeroCounts(): Record<LayerType, number> {
    return { text: 0, shape: 0, image: 0, rotator: 0, bar: 0 };
  }

  // Continue numbering after the highest loaded name, e.g. "Text3" -> Text4.
  private syncLayerCounts() {
    this.layerCounts = this.zeroCounts();
    for (const layer of this.layers) {
      const n = automaticNumber(layer.name, layer.meter) ?? 0;
      this.layerCounts[layer.type] = Math.max(this.layerCounts[layer.type], n);
    }
  }

  /** A copy of the layer list, bottom to top. */
  getLayers(): LayerConfig[] {
    return [...this.layers];
  }
}

/** Older projects may hold another sample text for a measure. */
function withCurrentSample(layer: LayerConfig): LayerConfig {
  const text = sampleText(layer.measure);
  if (layer.meter.type !== "text" || !text || layer.measure === "custom-text") {
    return layer;
  }
  return { ...layer, meter: { ...layer.meter, text } };
}

const newLayerId = () =>
  `layer_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;

/** Position that keeps the middle of a box where it is at a new size. */
const keepMiddle = (
  box: { x: number; y: number; w: number; h: number },
  w: number,
  h: number,
) => ({
  x: Math.round(box.x + (box.w - w) / 2),
  y: Math.round(box.y + (box.h - h) / 2),
});

export const layerManager = LayerManager.getInstance();

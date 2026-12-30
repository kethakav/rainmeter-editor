//LayerManager.ts
// import { useToolContext } from '@/context/ToolContext';
import { arrayMove } from "@dnd-kit/sortable";
import {
  ActiveSelection,
  Canvas,
  Circle,
  FabricObject,
  FabricObjectProps,
  Rect,
  Triangle,
  IText,
  FabricImage,
  Group,
  Line,
  Text,
  util,
} from "fabric";
import { platform } from "@/platform";
import { defaultTextFont, SingleFontLoad } from "./singleFontLoad";
import {
  LayerConfig,
  LayerProperties,
  LayerType,
  ShapeSubType,
} from "@/types/layers";
import {
  ProjectFile,
  projectFontFamilies,
  restoreProject,
  SavedBackground,
  serializeProject,
} from "./ProjectSerializer";

/** LayerConfig fields that addLayer otherwise fills with defaults (used on load). */
export interface AddLayerOptions {
  id?: string;
  name?: string;
  visible?: boolean;
  locked?: boolean;
  measure?: string;
  fontName?: string;
  /** Select the new layer (default true). */
  select?: boolean;
}

/**
 * Make left/top the object's top-left corner without moving it. Text saved
 * before this was the rule has Fabric 7's default center origin.
 */
function anchorTopLeft(object: FabricObject) {
  if (object.originX === "left" && object.originY === "top") return;
  const { x, y } = object.getPointByOrigin("left", "top");
  object.set({ originX: "left", originY: "top", left: x, top: y });
}

class LayerManager {
  private static instance: LayerManager | null = null;
  public canvas: Canvas | null = null;
  private skinBackground: FabricObject | null = null;

  public activeTool: string = "select";
  public shapeSubType: ShapeSubType = "rect";

  public layers: LayerConfig[] = [];

  private listeners: (() => void)[] = [];

  private layerCounts: { [key in LayerType]: number } = {
    [LayerType.TEXT]: 0,
    [LayerType.SHAPE]: 0,
    [LayerType.IMAGE]: 0,
    [LayerType.ROTATOR]: 0,
    [LayerType.BAR]: 0,
  };

  private constructor() {} // Make the constructor private

  public static getInstance(): LayerManager {
    if (!LayerManager.instance) {
      LayerManager.instance = new LayerManager();
    }
    return LayerManager.instance;
  }

  public setCanvas(canvas: Canvas) {
    this.canvas = canvas;
  }

  public getCanvas() {
    return this.canvas;
  }

  public setSkinBackground() {
    if (this.canvas) {
      const skinBackground = new Rect({
        width: 400,
        height: 300,
        stroke: "#838383",
        fill: "#ffffff",
        strokeWidth: 1,
        originX: "center",
        originY: "center",
        strokeDashArray: [5, 5],
        hasControls: false,
        hasBorders: false,
      });

      const backgroundText = new Text("Skin Background", {
        lockScalingX: true,
        lockScalingY: true,
        fontSize: 18,
        fontFamily: "Arial",
        fill: "#838383",
        opacity: 1,
        originX: "center",
        originY: "center",
        hasControls: false,
        hasBorders: false,
      });

      const backgroundGroup = new Group([skinBackground, backgroundText], {
        left: 400,
        top: 200,
        originX: "left",
        originY: "top",
        hasControls: false,
        hasBorders: false,
      });
      backgroundGroup.setCoords();
      // background group clipping so that it doesn't clip object when the objects are scaled

      backgroundGroup.set({
        visible: true,
      });
      this.skinBackground = backgroundGroup;

      this.canvas.sendObjectToBack(backgroundGroup);
      this.canvas.add(backgroundGroup);
      this.canvas.renderAll();
      this.markSaved(); // An empty new project has nothing to lose.
      this.blankProject = this.getProjectSnapshot();
      this.notifyProjectReset();
    }
  }

  public getSkinBackground() {
    return this.skinBackground;
  }

  private toolChangeListeners: (() => void)[] = [];

  setActiveTool(tool: string) {
    this.activeTool = tool;
    // Notify tool change listeners
    this.toolChangeListeners.forEach((listener) => listener());
  }

  setShapeSubType(subType: ShapeSubType) {
    this.shapeSubType = subType;
  }

  // Add methods to subscribe and unsubscribe to tool changes
  subscribeToToolChanges(listener: () => void) {
    this.toolChangeListeners.push(listener);
  }

  unsubscribeFromToolChanges(listener: () => void) {
    this.toolChangeListeners = this.toolChangeListeners.filter(
      (l) => l !== listener,
    );
  }

  addLayerWithMouse(x: number, y: number) {
    if (this.canvas) {
      if (this.activeTool === "text") {
        this.addTextLayer("Hello There!", x, y);
        this.setActiveTool("select");
      }
      if (this.activeTool === "image") {
        this.addImageLayer(x, y);
        this.setActiveTool("select");
      }
      if (this.activeTool === "rotator") {
        this.addRotatorLayer(x, y);
        this.setActiveTool("select");
      }
      if (this.activeTool === "bar") {
        this.addBarLayer(x, y);
        this.setActiveTool("select");
      }
      if (this.activeTool === "shape") {
        this.addShapeLayer(this.shapeSubType, { left: x, top: y });
        this.setActiveTool("select");
      }
    }

    return;
  }

  // Add a new layer to the stack
  addLayer(
    type: LayerType,
    fabricObject: FabricObject,
    imageSrc: string = "",
    UIElements: FabricObject = new Group(),
    properties: LayerProperties[] = [],
    options: AddLayerOptions = {},
  ) {
    if (this.canvas) {
      const newLayer: LayerConfig = {
        id: options.id ?? this.generateUniqueId(),
        // mmtype,
        type,
        fabricObject,
        visible: options.visible ?? true,
        locked: options.locked ?? false,
        name: options.name ?? this.generateLayerName(type),
        measure: "",
        fontName: "null",
        imageSrc: imageSrc,
        UIElements: UIElements,
        properties: properties,
      };

      // Set measure
      if (type === LayerType.TEXT) {
        newLayer.measure = "custom-text";
      }
      if (type === LayerType.ROTATOR) {
        newLayer.measure = "rotator-time-second";
      }
      if (options.measure !== undefined) newLayer.measure = options.measure;
      if (options.fontName !== undefined) newLayer.fontName = options.fontName;

      // Add to canvas and layers array
      this.canvas.add(fabricObject);
      this.canvas.add(UIElements);
      this.layers.push(newLayer);
      this.notifyListeners();

      // Select the newly added layer
      if (options.select ?? true) this.selectLayer(newLayer.id);

      //   return newLayer;
    }
    // return null; // Return null if canvas is not set
  }

  // Add text layer
  async addTextLayer(text: string = "Hello There!", x: number, y: number) {
    const fontFamily = await defaultTextFont();
    await SingleFontLoad(fontFamily);

    if (this.canvas) {
      const textObject = new IText(text, {
        left: x,
        top: y,
        fill: "black",
        fontFamily,
        textAlign: "justify-left",
        fontSize: 24,
        hasControls: false,
        // Rainmeter's X/Y is the text's top-left (see anchorTopLeft).
        originX: "left",
        originY: "top",
      });

      this.addLayer(LayerType.TEXT, textObject);
    } else {
      return null;
    }
  }

  public updateFontForSelectedLayer(font: string) {
    if (this.canvas) {
      const activeObject = this.canvas.getActiveObject();
      if (activeObject) {
        const activeLayer = this.getLayerByFabricObject(activeObject);
        if (activeLayer) {
          activeLayer.fontName = font; // Update the font
        }
        activeObject.set("fontFamily", font); // Update the font
        this.canvas.renderAll(); // Re-render the canvas to reflect changes
      }
    }
  }

  public async updateImageForSelectedLayer(imageSource: string) {
    // const { setSelectedLayerId, setSelectedLayer } = useLayerContext();
    const assetUrl = platform.imageUrl(imageSource);

    if (this.canvas) {
      const activeObject = this.canvas.getActiveObject();
      if (activeObject) {
        const activeLayer = this.getLayerByFabricObject(activeObject);
        // Update the image source
        const fabricImage = activeObject as FabricImage;
        await fabricImage.setSrc(assetUrl);
        if (activeLayer) {
          activeLayer.imageSrc = imageSource; // Update the image source
          const offsetX = activeLayer.properties.find(
            (prop) => prop.property === "offsetX",
          );
          const offsetY = activeLayer.properties.find(
            (prop) => prop.property === "offsetY",
          );
          if (offsetX) {
            offsetX.value = "0";
          }
          if (offsetY) {
            offsetY.value = "0";
          }
          // setSelectedLayerId(activeLayer.id);
          // setSelectedLayer(activeLayer);
        }
        // update properties Sidebar
        // this.updatePropertiesSidebar(activeLayer);

        // offsetX: layer.properties.find(prop => prop.property === 'offsetX')?.value.toString() || '0',

        activeLayer?.UIElements.set({
          visible: true,
          left: activeLayer.fabricObject.left,
          top: activeLayer.fabricObject.top,
        });
        activeLayer?.fabricObject.setCoords();
        this.canvas.renderAll(); // Re-render the canvas to reflect changes
        // Refresh the panel (new size) and record an undo step: picking a file
        // ends with no pointer or key event on the page.
        this.canvas.fire("object:modified", { target: activeObject } as never);
        this.notifyLayerChange();
      }
    }
  }

  public getLayerByFabricObject(fabricObject: FabricObject) {
    return this.layers.find((layer) => layer.fabricObject === fabricObject);
  }

  public updateMeasureForSelectedLayer(measure: string) {
    if (this.canvas) {
      const activeObject = this.canvas.getActiveObject();
      if (activeObject) {
        const actLayer = this.getLayerByFabricObject(activeObject);
        if (actLayer) {
          actLayer.measure = measure; // Update the measure in the layerConfig
          // Time ========================================================================
          if (measure === "time-hour-minute-24") {
            activeObject.set("text", "15:15");
          }
          if (measure === "time-hour-minute-12") {
            activeObject.set("text", "03:15 PM");
          }
          if (measure === "time-hour-24") {
            activeObject.set("text", "15");
          }
          if (measure === "time-hour-12") {
            activeObject.set("text", "03");
          }
          if (measure === "time-minute") {
            activeObject.set("text", "30");
          }
          if (measure === "time-second") {
            activeObject.set("text", "45");
          }
          if (measure === "time-am-pm") {
            activeObject.set("text", "PM");
          }
          // Date ========================================================================
          if (measure === "date-yyyy-mm-dd") {
            activeObject.set("text", "2025-01-01");
          }
          if (measure === "date-mm-dd-yy") {
            activeObject.set("text", "01/01/25");
          }
          if (measure === "custom-text") {
            activeObject.set("text", "Custom Text");
          }
          if (measure === "date-month-number") {
            activeObject.set("text", "01");
          }
          if (measure === "date-month-full") {
            activeObject.set("text", "January");
          }
          if (measure === "date-month-short") {
            activeObject.set("text", "Jan");
          }
          if (measure === "date-day-number") {
            activeObject.set("text", "01");
          }
          if (measure === "date-day-full") {
            activeObject.set("text", "Monday");
          }
          if (measure === "date-day-short") {
            activeObject.set("text", "Mon");
          }
          if (measure === "date-year-short") {
            activeObject.set("text", "25");
          }
          if (measure === "date-year-full") {
            activeObject.set("text", "2025");
          }
          // CPU =============================================================================
          if (measure === "cpu-average") {
            activeObject.set("text", "69%");
          }
          if (measure === "cpu-core-1") {
            activeObject.set("text", "10%");
          }
          if (measure === "cpu-core-2") {
            activeObject.set("text", "20%");
          }
          if (measure === "cpu-core-3") {
            activeObject.set("text", "30%");
          }
          if (measure === "cpu-core-4") {
            activeObject.set("text", "40%");
          }
          if (measure === "cpu-core-5") {
            activeObject.set("text", "50%");
          }
          if (measure === "cpu-core-6") {
            activeObject.set("text", "60%");
          }
          if (measure === "cpu-core-7") {
            activeObject.set("text", "70%");
          }
          if (measure === "cpu-core-8") {
            activeObject.set("text", "80%");
          }
          // DISK ==============================================================================
          if (measure === "disk-c-label") {
            activeObject.set("text", "Windows");
          }
          if (measure === "disk-c-total-space") {
            activeObject.set("text", "123456789 B");
          }
          if (measure === "disk-c-free-space") {
            activeObject.set("text", "123456789 B");
          }
          if (measure === "disk-c-used-space") {
            activeObject.set("text", "123456789 B");
          }
          // RAM =============================================================================

          this.canvas.renderAll(); // Re-render the canvas to reflect changes
        }
      }
      // if (activeObject) {
      //   activeObject.set('fontFamily', measure); // Update the font
      //   this.canvas.renderAll(); // Re-render the canvas to reflect changes
      // }
    }
  }

  /** Add an image layer; without `source`, the placeholder image. */
  async addImageLayer(x: number, y: number, source?: string) {
    if (this.canvas) {
      try {
        const imageSrc =
          source ?? (await platform.bundledImage("image-placeholder.png"));
        const img: FabricImage = await FabricImage.fromURL(
          platform.imageUrl(imageSrc),
          { crossOrigin: "anonymous" },
        );
        img.set({
          left: x,
          top: y,
          outerHeight: img.height,
          outerWidth: img.width,
          scaleX: 1,
          scaleY: 1,
          originX: "center",
          originY: "center",
          hasControls: false,
        });
        this.addLayer(LayerType.IMAGE, img, imageSrc);
      } catch (error) {
        console.error("Error loading image:", error);
      }
    } else {
      return null;
    }
  }

  async addRotatorLayer(x: number, y: number) {
    if (this.canvas) {
      // Use fromURL correctly with await
      try {
        const source = await platform.bundledImage("Needle.png");
        const backgroundSourcePath = await platform.bundledImage(
          "RotatorBackground2.png",
        );
        const assetUrl = platform.imageUrl(source);
        const backgroundAssetUrl = platform.imageUrl(backgroundSourcePath);
        const backgroundImg: FabricImage = await FabricImage.fromURL(
          backgroundAssetUrl,
          { crossOrigin: "anonymous" },
        );
        backgroundImg.set({
          left: x,
          top: y,
          outerHeight: backgroundImg.height,
          outerWidth: backgroundImg.width,
          scaleX: 1,
          scaleY: 1,
          originX: "center",
          originY: "center",
          hasControls: false,
        });
        this.addLayer(LayerType.IMAGE, backgroundImg, backgroundSourcePath);
        const img: FabricImage = await FabricImage.fromURL(assetUrl, {
          crossOrigin: "anonymous",
        });
        img.set({
          left: x,
          top: y,
          outerHeight: img.height,
          outerWidth: img.width,
          originX: "center",
          originY: "center",
          centeredScaling: true,
          centeredRotation: true,
          angle: 0,
          scaleX: 1,
          scaleY: 1,
          hasControls: false,
        });
        const rangeIndicator = new Circle({
          radius: 40,
          originX: "center",
          originY: "center",
          centeredScaling: true,
          centeredRotation: true,
          left: x,
          top: y,
          angle: -90,
          startAngle: 0,
          endAngle: 90,
          stroke: "#0F0",
          opacity: 0.5,
          strokeWidth: 25,
          fill: "",
        });
        const indLine = new Line([x, y, x + 50, y], {
          stroke: "#000",
          strokeWidth: 2,
          opacity: 0,
          hasControls: false,
        });
        const pivotPoint = new Circle({
          radius: 5,
          originX: "center",
          originY: "center",
          centeredScaling: true,
          centeredRotation: true,
          fill: "#FF0000",
          opacity: 0.5,
          left: x,
          top: y,
          hasControls: false,
        });
        const UIElements = new Group([pivotPoint, rangeIndicator, indLine], {
          visible: true,
          hasControls: false,
          interactive: false,
          selectable: false,
          perPixelTargetFind: true,
          originX: "center",
          originY: "center",
          centeredScaling: true,
          centeredRotation: true,
        });

        // set the UIElements visible

        // add layerProperties
        const layerProperties: LayerProperties[] = [
          {
            property: "offsetX",
            value: "0",
          },
          {
            property: "offsetY",
            value: "0",
          },
          {
            property: "startAngle",
            value: "0",
          },
          {
            property: "rotationAngle",
            value: "90",
          },
        ];
        this.addLayer(
          LayerType.ROTATOR,
          img,
          source,
          UIElements,
          layerProperties,
        );
      } catch (error) {
        console.error("Error loading image:", error);
      }
    } else {
      return null;
    }
  }

  async addBarLayer(x: number, y: number) {
    if (this.canvas) {
      try {
        // Fabric 7 defaults to a center origin. The bar must be anchored at
        // its top-left: the foreground fills from the left edge of the
        // background, and the exporter reads the group's left/top as X/Y.
        const background = new Rect({
          left: x,
          top: y,
          originX: "left",
          originY: "top",
          width: 200,
          height: 50,
          fill: "#000000",
          hasControls: false,
        });
        const foreground = new Rect({
          left: x,
          top: y,
          originX: "left",
          originY: "top",
          width: 150,
          height: 50,
          fill: "#FFA500",
          hasControls: false,
        });
        const bar = new Group([background, foreground], {
          originX: "left",
          originY: "top",
          centeredScaling: true,
          centeredRotation: true,
          hasControls: false,
          perPixelTargetFind: true,
        });
        // const layerProperties: LayerProperties[] = [
        //   {
        //     property: "barOrientation",
        //     value: 'horizontal'
        //   },
        //   {
        //     property: "flip",
        //     value: '0'
        //   }
        // ];
        this.addLayer(LayerType.BAR, bar);
      } catch (error) {
        console.error("Error loading image:", error);
      }
    }
  }

  subscribeToLayerChanges(listener: () => void) {
    this.listeners.push(listener);
  }

  unsubscribeFromLayerChanges(listener: () => void) {
    this.listeners = this.listeners.filter((l) => l !== listener);
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => listener());
  }

  // Notify subscribers of layer changes
  private notifyLayerChange() {
    this.listeners.forEach((listener) => listener());
  }

  // Add shape layer
  addShapeLayer(
    type: ShapeSubType = "rect",
    options: Partial<FabricObjectProps> = {},
  ) {
    if (this.canvas) {
      let shapeObject: FabricObject;
      const defaultProps = {
        hasControls: true,
        strokeUniform: true,
      };

      switch (type) {
        case "rect":
          shapeObject = new Rect({
            width: 100,
            height: 100,
            fill: "#4A90D9",
            stroke: "#2C5F8A",
            strokeWidth: 2,
            rx: 0,
            ry: 0,
            ...defaultProps,
            ...options,
          });
          break;
        case "circle":
          shapeObject = new Circle({
            radius: 50,
            fill: "#50B86C",
            stroke: "#2D7A42",
            strokeWidth: 2,
            ...defaultProps,
            ...options,
          });
          break;
        case "triangle":
          shapeObject = new Triangle({
            width: 100,
            height: 100,
            fill: "#E05D5D",
            stroke: "#9B2C2C",
            strokeWidth: 2,
            ...defaultProps,
            ...options,
          });
          break;
        case "line":
          shapeObject = new Line([0, 0, 150, 0], {
            stroke: "#333333",
            strokeWidth: 3,
            left: options.left || 100,
            top: options.top || 100,
            ...defaultProps,
          });
          break;
        default:
          shapeObject = new Rect({
            width: 100,
            height: 100,
            fill: "#4A90D9",
            stroke: "#2C5F8A",
            strokeWidth: 2,
            ...defaultProps,
            ...options,
          });
      }

      // Store the shape sub-type in properties
      const shapeProperties: LayerProperties[] = [
        { property: "shapeType", value: type },
      ];

      this.addLayer(
        LayerType.SHAPE,
        shapeObject,
        "",
        new Group(),
        shapeProperties,
      );
    }
  }

  // Add image layer
  //   addImageLayer(imageSource: string): Promise<LayerConfig> {
  //     return new Promise((resolve, reject) => {
  //       fabric.Image.fromURL(imageSource, (img) => {
  //         img.set({
  //           left: 100,
  //           top: 100,
  //           scaleX: 0.5,
  //           scaleY: 0.5
  //         });

  //         const layer = this.addLayer(LayerType.IMAGE, img);
  //         resolve(layer);
  //       }, (error) => {
  //         console.error('Error loading image:', error);
  //         reject(error);
  //       });
  //     });
  //   }

  // Remove a layer by ID
  removeLayer(layerId: string): void {
    if (this.canvas) {
      const layerIndex = this.layers.findIndex((layer) => layer.id === layerId);

      if (layerIndex !== -1) {
        const layer = this.layers[layerIndex];

        // Remove from canvas
        this.canvas.remove(layer.fabricObject);
        this.canvas.remove(layer.UIElements);

        // Remove from layers array
        this.layers.splice(layerIndex, 1);

        // Render canvas
        this.canvas.renderAll();
        this.notifyLayerChange();
      }
    }
  }

  // Layers behind the current canvas selection (one object or a multi-selection)
  public getSelectedLayers(): LayerConfig[] {
    const active = this.canvas?.getActiveObjects() ?? [];
    return this.layers.filter((layer) => active.includes(layer.fabricObject));
  }

  public removeSelectedLayers(): void {
    const selected = this.getSelectedLayers();
    if (!this.canvas || selected.length === 0) return;
    // Drop the selection first so grouped objects go back to canvas coordinates
    this.canvas.discardActiveObject();
    selected.forEach((layer) => this.removeLayer(layer.id));
  }

  // Move the selected layers by (dx, dy) canvas pixels
  public nudgeSelectedLayers(dx: number, dy: number): void {
    const canvas = this.canvas;
    const active = canvas?.getActiveObject();
    const selected = this.getSelectedLayers();
    if (!canvas || !active || selected.length === 0) return;

    active.set({ left: active.left + dx, top: active.top + dy });
    active.setCoords();
    selected.forEach(({ UIElements }) => {
      UIElements.set({ left: UIElements.left + dx, top: UIElements.top + dy });
      UIElements.setCoords();
    });
    canvas.renderAll();
    // Property panels refresh on object:modified
    canvas.fire("object:modified", { target: active } as never);
  }

  public getSelectedLayerId(): string | null {
    const activeObject = this.canvas?.getActiveObject();
    const layer = this.layers.find(
      (layer) => layer.fabricObject === activeObject,
    );
    return layer?.id ?? null;
  }

  // Method to move a layer in the layers array
  public moveLayer(layerId: string, direction: "up" | "down") {
    const layerIndex = this.layers.findIndex((layer) => layer.id === layerId);
    if (layerIndex === -1) return; // Layer not found

    if (direction === "up" && layerIndex > 0) {
      // Move layer up
      const newOrder = arrayMove(this.layers, layerIndex, layerIndex - 1);
      this.layers = newOrder;
    } else if (direction === "down" && layerIndex < this.layers.length - 1) {
      // Move layer down
      const newOrder = arrayMove(this.layers, layerIndex, layerIndex + 1);
      this.layers = newOrder;
    }

    this.updateCanvasLayerOrder();
    // Notify any subscribers that layers have changed
    this.notifyLayerChange();
  }

  // Select a layer by ID
  public selectLayer(layerId: string): void {
    if (this.canvas) {
      const layer = this.layers.find((l) => l.id === layerId);

      if (layer) {
        // Deselect all objects
        this.canvas.discardActiveObject();

        // Select the specific object
        this.canvas.setActiveObject(layer.fabricObject);

        this.canvas.renderAll();
      }
    }
  }

  // Accepts reordered layers array and updates the internal layers order
  public reorderLayers(newOrder: string[]): void {
    this.layers = newOrder.map((id) =>
      this.layers.find((layer) => layer.id === id)!,
    );
    this.notifyLayerChange(); // Notify subscribers about the updated order
  }

  // Toggle layer visibility
  toggleLayerVisibility(layerId: string): void {
    if (this.canvas) {
      const layer = this.layers.find((l) => l.id === layerId);

      if (layer) {
        layer.visible = !layer.visible;
        layer.fabricObject.set("visible", layer.visible);
        this.canvas.renderAll();
      }
    }
  }

  // Lock/unlock layer
  toggleLayerLock(layerId: string): void {
    if (this.canvas) {
      const layer = this.layers.find((l) => l.id === layerId);

      if (layer) {
        layer.locked = !layer.locked;
        layer.fabricObject.set("selectable", !layer.locked);
        this.canvas.renderAll();
      }
    }
  }

  public updateCanvasLayerOrder(): void {
    const selected = this.canvas?.getActiveObject();
    if (this.canvas) {
      // Remove all objects
      this.canvas.getObjects().forEach((obj) => {
        if (this.canvas) {
          this.canvas.remove(obj);
        }
      });

      // Re-add in the correct order
      this.layers.forEach((layer) => {
        if (this.canvas) {
          this.canvas.add(layer.fabricObject);
        }
      });

      if (this.skinBackground) {
        this.canvas.add(this.skinBackground);
        this.canvas.sendObjectToBack(this.skinBackground);
      }

      if (selected) {
        this.canvas.setActiveObject(selected);
      }
      this.canvas.renderAll();
    } else {
      console.warn("Canvas is not set. Unable to update layer order.");
    }
  }

  // Project save/load ========================================================

  /** JSON of the last saved/loaded state; null until the first baseline. */
  private savedSnapshot: string | null = null;

  /** The empty project the editor starts with, for "New Project". */
  public blankProject: ProjectFile | null = null;

  /** Called when the editor starts a new project or opens one (not on undo). */
  private projectResetListeners: (() => void)[] = [];

  public subscribeToProjectReset(listener: () => void) {
    this.projectResetListeners.push(listener);
  }

  private notifyProjectReset() {
    this.projectResetListeners.forEach((listener) => listener());
  }

  /** Serialize the whole editor state (see ProjectSerializer). */
  public getProjectSnapshot(): ProjectFile {
    const canvas = this.canvas;
    const active = canvas?.getActiveObject();
    // Objects inside a multi-selection report coordinates relative to it, so
    // dissolve it while serializing and select the same objects again after.
    if (canvas && active instanceof ActiveSelection) {
      const objects = active.getObjects();
      canvas.discardActiveObject();
      const snapshot = this.serializeState();
      canvas.setActiveObject(new ActiveSelection(objects, { canvas }));
      canvas.requestRenderAll();
      return snapshot;
    }
    return this.serializeState();
  }

  private serializeState(): ProjectFile {
    return serializeProject({
      layers: this.layers,
      background: this.skinBackground as Group | null,
    });
  }

  /** Record the current (or given) state as saved. */
  public markSaved(snapshot: ProjectFile = this.getProjectSnapshot()) {
    this.savedSnapshot = JSON.stringify(snapshot);
  }

  /**
   * True if the editor state differs from the last save/load. Compares full
   * snapshots, so edits made directly on Fabric objects by the property panels
   * count too, and undoing a change by hand clears it.
   */
  public hasUnsavedChanges(): boolean {
    if (this.savedSnapshot === null) return this.layers.length > 0;
    return !this.isSavedState(JSON.stringify(this.getProjectSnapshot()));
  }

  /** True if `json` (of a project snapshot) is the last saved/loaded state. */
  public isSavedState(json: string): boolean {
    return json === this.savedSnapshot;
  }

  /** Remove every layer (the skin background stays). */
  public clearLayers() {
    if (!this.canvas) return;
    this.canvas.discardActiveObject();
    for (const layer of this.layers) {
      this.canvas.remove(layer.fabricObject);
      this.canvas.remove(layer.UIElements);
    }
    this.layers = [];
    for (const type of Object.values(LayerType)) this.layerCounts[type] = 0;
    this.canvas.requestRenderAll();
    this.notifyListeners();
  }

  /**
   * Replace the current project. All objects are rebuilt before anything is
   * cleared, so a project that fails to load leaves the canvas as it was.
   */
  public async loadProject(
    project: ProjectFile,
    {
      // Undo/redo restore a state of the same project: keep the saved baseline
      // (so unsaved-changes checks stay right) and the undo history.
      isUndoStep = false,
      // The project isn't in a file as it is now (e.g. restored autosave):
      // it counts as unsaved until the next save.
      unsaved = false,
    }: { isUndoStep?: boolean; unsaved?: boolean } = {},
  ) {
    const canvas = this.canvas;
    if (!canvas) throw new Error("The canvas is not ready yet.");

    // Load custom fonts first so text is measured with the right font.
    for (const family of projectFontFamilies(project)) {
      await SingleFontLoad(family);
    }

    const { background, layers } = await restoreProject<FabricObject>(project, {
      toAssetUrl: (source, data) =>
        platform.imageUrl(source, {
          width: Number(data.width),
          height: Number(data.height),
        }),
      reviveObject: async (data) => {
        const [object] = await util.enlivenObjects<FabricObject>([data]);
        return object;
      },
    });

    this.clearLayers();
    if (background) this.applySkinBackground(background);

    for (const layer of layers) {
      if (layer.type === LayerType.TEXT) anchorTopLeft(layer.fabricObject);
      this.addLayer(
        layer.type,
        layer.fabricObject,
        layer.imageSrc,
        layer.UIElements ?? new Group(),
        layer.properties,
        {
          id: layer.id,
          name: layer.name,
          visible: layer.visible,
          locked: layer.locked,
          measure: layer.measure,
          fontName: layer.fontName,
          select: false,
        },
      );
      layer.fabricObject.setCoords();
    }
    this.syncLayerCounts();

    canvas.discardActiveObject();
    canvas.requestRenderAll();
    this.notifyListeners();
    if (!isUndoStep) {
      if (unsaved) this.savedSnapshot = "";
      else this.markSaved();
      this.notifyProjectReset();
    }
  }

  private applySkinBackground(bg: SavedBackground) {
    const group = this.skinBackground as Group | null;
    const rect = group?._objects[0] as Rect | undefined;
    if (!group || !rect) return;
    // Same steps as SkinProperties: resize the rect, then the group.
    rect.set({
      width: bg.rectWidth,
      height: bg.rectHeight,
      left: 0,
      top: 0,
      fill: bg.fill,
    });
    group.set({
      left: bg.left,
      top: bg.top,
      width: bg.width,
      height: bg.height,
    });
    rect.setCoords();
    group.setCoords();
  }

  // Continue numbering after the highest loaded name, e.g. "Text3" -> Text4.
  private syncLayerCounts() {
    for (const type of Object.values(LayerType)) this.layerCounts[type] = 0;
    for (const layer of this.layers) {
      const n = Number(layer.name.match(/(\d+)$/)?.[1] ?? 0);
      this.layerCounts[layer.type] = Math.max(this.layerCounts[layer.type], n);
    }
  }

  // Generate unique ID for layers
  private generateUniqueId(): string {
    return `layer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Generate default layer name
  private generateLayerName(type: LayerType): string {
    this.layerCounts[type] += 1;
    let label: string;
    if (type === LayerType.SHAPE) {
      const subTypeLabels: Record<ShapeSubType, string> = {
        rect: "Rectangle",
        circle: "Circle",
        triangle: "Triangle",
        line: "Line",
      };
      label = subTypeLabels[this.shapeSubType] || "Shape";
    } else {
      const typeLabels = {
        [LayerType.TEXT]: "Text",
        [LayerType.SHAPE]: "Shape",
        [LayerType.IMAGE]: "Image",
        [LayerType.ROTATOR]: "Rotator",
        [LayerType.BAR]: "Bar",
      };
      label = typeLabels[type];
    }

    return `${label}${this.layerCounts[type]}`;
  }

  // Get all layers
  getLayers(): LayerConfig[] {
    return [...this.layers];
  }
}

export const layerManager = LayerManager.getInstance();

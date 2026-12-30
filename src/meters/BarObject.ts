// A bar layer on the Fabric canvas. Fabric only selects and drags it; the data
// and the drawing are ours (bar.ts).
import { FabricObject } from "fabric";
import { BarMeter, drawBar } from "./bar";

export class BarObject extends FabricObject {
  static type = "BarMeter";

  private style: Omit<BarMeter, "x" | "y" | "w" | "h">;

  constructor({ x, y, w, h, ...style }: BarMeter) {
    super({
      left: x,
      top: y,
      width: w,
      height: h,
      originX: "left",
      originY: "top",
      strokeWidth: 0,
      hasControls: false,
      objectCaching: false,
    });
    this.style = style;
  }

  /**
   * The bar's data. Position and size live in Fabric's fields, which change
   * while dragging, so there is only one copy of them.
   */
  get meter(): BarMeter {
    return {
      ...this.style,
      x: this.left,
      y: this.top,
      w: this.width,
      h: this.height,
    };
  }

  update(change: Partial<Omit<BarMeter, "type">>) {
    const { x, y, w, h, ...style } = { ...this.meter, ...change };
    this.style = style;
    this.set({ left: x, top: y, width: w, height: h });
    this.setCoords();
  }

  _render(ctx: CanvasRenderingContext2D) {
    // Fabric's origin while drawing is the object's center.
    ctx.translate(-this.width / 2, -this.height / 2);
    drawBar(ctx, this.meter);
  }
}

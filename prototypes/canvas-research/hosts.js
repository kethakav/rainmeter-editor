// Our own drawing code (render.js) placed inside Fabric and Konva objects: the
// library then only supplies selection, handles and dragging.
import { box, drawUnit } from "./render.js";

export function fabricHost(F, el, skin, env, interactive = false) {
  class MeterObject extends F.FabricObject {
    static type = "Meter";
    _render(ctx) {
      ctx.translate(-this.width / 2, -this.height / 2);
      drawUnit(ctx, this.meter, skin, env, {
        x: 0,
        y: 0,
        w: this.width,
        h: this.height,
      });
    }
  }
  const C = interactive ? F.Canvas : F.StaticCanvas;
  const c = new C(el, {
    width: skin.width,
    height: skin.height,
    enableRetinaScaling: true,
  });
  const g = document.createElement("canvas").getContext("2d");
  for (const m of skin.meters.filter((x) => !x.container)) {
    const b = box(g, m, env);
    const o = new MeterObject({
      left: b.x,
      top: b.y,
      width: b.w,
      height: b.h,
      originX: "left",
      originY: "top",
      strokeWidth: 0,
      objectCaching: false,
    });
    o.meter = m;
    c.add(o);
  }
  c.renderAll();
  return c;
}

export function konvaHost(K, host, skin, env) {
  const stage = new K.Stage({
    container: host,
    width: skin.width,
    height: skin.height,
  });
  const layer = new K.Layer();
  const g = document.createElement("canvas").getContext("2d");
  for (const m of skin.meters.filter((x) => !x.container)) {
    const b = box(g, m, env);
    layer.add(
      new K.Shape({
        x: b.x,
        y: b.y,
        width: b.w,
        height: b.h,
        sceneFunc: (c) =>
          drawUnit(c._context, m, skin, env, { x: 0, y: 0, w: b.w, h: b.h }),
      }),
    );
  }
  stage.add(layer);
  layer.draw();
  return stage;
}

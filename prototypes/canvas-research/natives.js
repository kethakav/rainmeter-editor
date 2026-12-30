// The same skin built from each library's own ready-made objects, using as
// little custom code as the library allows. Positions come from render.js's
// box() so that only drawing is compared. "gap" lists what had to be left out
// or worked around.
import { box, color } from "./render.js";
import { list, num } from "./ini.js";
const DEG = 180 / Math.PI;
const PT = 4 / 3;
const mod = (m, k) =>
  m.shape
    .split("|")
    .map((s) => s.trim())
    .find((s) => s.startsWith(k))
    ?.slice(k.length)
    .trim();

/** The font's own line height, handed to each library's lineHeight option. */
function lineRatio(g, m) {
  g.font = `100px "${m.fontface}"`;
  const f = g.measureText("x");
  return (f.fontBoundingBoxAscent + f.fontBoundingBoxDescent) / 100;
}

export async function fabricNative(F, el, skin, env) {
  const c = new F.StaticCanvas(el, {
    width: skin.width,
    height: skin.height,
    enableRetinaScaling: true,
  });
  const g = el.getContext("2d");
  const o = { originX: "left", originY: "top", strokeWidth: 0 };
  const add = {
    String(m, b) {
      const p = m.padding ? list(m.padding).map(Number) : [0, 0, 0, 0];
      if (m.solidcolor)
        c.add(
          new F.Rect({
            ...o,
            left: b.x,
            top: b.y,
            width: b.w,
            height: b.h,
            fill: color(m.solidcolor),
          }),
        );
      const t = {
        ...o,
        left: b.x + p[0],
        top: b.y + p[1],
        angle: num(m.angle) * DEG,
        fontFamily: m.fontface,
        fontSize: num(m.fontsize) * PT,
        fill: color(m.fontcolor),
      };
      if (m.stringeffect)
        t.shadow = new F.Shadow({
          color: color(m.fonteffectcolor),
          offsetX: 1,
          offsetY: 1,
          blur: 0,
        });
      if (m.w) {
        // No "…" and no height limit in Fabric: clip instead.
        const T = new F.Textbox(m.text, {
          ...t,
          width: num(m.w),
          lineHeight: lineRatio(g, m) / 1.13,
        });
        T.clipPath = new F.Rect({
          left: 0,
          top: (num(m.h) - T.height) / 2,
          width: num(m.w),
          height: num(m.h),
          originX: "center",
          originY: "center",
          strokeWidth: 0,
        });
        c.add(T);
      } else c.add(new F.FabricText(m.text, t));
    },
    Shape(m, b) {
      const def = m.shape.split("|")[0].trim();
      const n = list(def.replace(/^\w+ /, "")).map(Number);
      const s = {
        originX: "center",
        originY: "center",
        fill: color(mod(m, "Fill Color")),
        stroke: color(mod(m, "Stroke Color")),
        strokeWidth: num(mod(m, "StrokeWidth")),
        angle: num(mod(m, "Rotate")),
      };
      if (def.startsWith("Rect"))
        c.add(
          new F.Rect({
            ...s,
            left: b.x + n[0] + n[2] / 2,
            top: b.y + n[1] + n[3] / 2,
            width: n[2],
            height: n[3],
            rx: n[4],
            ry: n[4],
          }),
        );
    },
    Image(m, b) {
      const i = new F.FabricImage(env.images[m.imagename], {
        ...o,
        left: b.x,
        top: b.y,
      });
      i.set({ scaleX: b.w / i.width, scaleY: b.h / i.height });
      if (m.imagetint) {
        i.filters = [
          new F.filters.BlendColor({
            color: `rgb(${m.imagetint.split(",").slice(0, 3)})`,
            mode: "multiply",
          }),
        ];
        i.applyFilters();
      }
      if (m.container) {
        const w = skin.meters.find((x) => x.name === m.container);
        const [cx, cy, r] = list(
          w.shape.split("|")[0].replace("Ellipse ", ""),
        ).map(Number);
        i.set({
          left: b.x + num(w.x),
          top: b.y + num(w.y),
          clipPath: new F.Circle({
            absolutePositioned: true,
            originX: "center",
            originY: "center",
            left: num(w.x) + cx,
            top: num(w.y) + cy,
            radius: r,
          }),
        });
      }
      c.add(i);
    },
    Rotator(m, b) {
      const a = env.values[m.name] * 360;
      const i = env.images[m.imagename];
      const v = new F.Point(-num(m.offsetx), -num(m.offsety)).rotate(a / DEG);
      c.add(
        new F.FabricImage(i, {
          ...o,
          left: b.x + b.w / 2 + v.x,
          top: b.y + b.h / 2 + v.y,
          angle: a,
        }),
      );
    },
    Bar(m, b) {
      c.add(
        new F.Rect({
          ...o,
          left: b.x,
          top: b.y,
          width: b.w,
          height: b.h,
          fill: color(m.solidcolor),
        }),
      );
      c.add(
        new F.Rect({
          ...o,
          left: b.x,
          top: b.y,
          width: b.w * env.values[m.name],
          height: b.h,
          fill: color(m.barcolor),
        }),
      );
    },
  };
  for (const m of skin.meters) add[m.meter](m, box(g, m, env));
  c.renderAll();
}

export function konvaNative(K, host, skin, env) {
  const stage = new K.Stage({
    container: host,
    width: skin.width,
    height: skin.height,
  });
  const layer = new K.Layer();
  const g = document.createElement("canvas").getContext("2d");
  const at = (b) => ({ x: b.x, y: b.y, width: b.w, height: b.h });
  const add = {
    String(m, b) {
      const p = m.padding ? list(m.padding).map(Number) : [0, 0, 0, 0];
      if (m.solidcolor)
        layer.add(new K.Rect({ ...at(b), fill: color(m.solidcolor) }));
      const t = {
        x: b.x + p[0],
        y: b.y + p[1],
        rotation: num(m.angle) * DEG,
        text: m.text,
        fontFamily: m.fontface,
        fontSize: num(m.fontsize) * PT,
        fill: color(m.fontcolor),
        lineHeight: lineRatio(g, m),
      };
      if (m.stringeffect)
        Object.assign(t, {
          shadowColor: color(m.fonteffectcolor),
          shadowOffset: { x: 1, y: 1 },
          shadowBlur: 0,
        });
      if (m.w)
        Object.assign(t, { width: num(m.w), height: num(m.h), ellipsis: true });
      layer.add(new K.Text(t));
    },
    Shape(m, b) {
      const def = m.shape.split("|")[0].trim();
      const n = list(def.replace(/^\w+ /, "")).map(Number);
      if (def.startsWith("Rect"))
        layer.add(
          new K.Rect({
            x: b.x + n[0] + n[2] / 2,
            y: b.y + n[1] + n[3] / 2,
            offsetX: n[2] / 2,
            offsetY: n[3] / 2,
            width: n[2],
            height: n[3],
            cornerRadius: n[4] || 0,
            fill: color(mod(m, "Fill Color")),
            stroke: color(mod(m, "Stroke Color")),
            strokeWidth: num(mod(m, "StrokeWidth")),
            rotation: num(mod(m, "Rotate")),
          }),
        );
    },
    Image(m, b) {
      const i = new K.Image({ ...at(b), image: env.images[m.imagename] });
      let into = layer;
      if (m.imagetint) {
        // Konva has no multiply tint; its RGB filter recolours instead. Custom filter:
        const [r, gr, bl] = m.imagetint.split(",").map((v) => v / 255);
        i.cache({ pixelRatio: 1 });
        i.filters([
          (d) => {
            for (let k = 0; k < d.data.length; k += 4) {
              d.data[k] *= r;
              d.data[k + 1] *= gr;
              d.data[k + 2] *= bl;
            }
          },
        ]);
      }
      if (m.container) {
        const w = skin.meters.find((x) => x.name === m.container);
        const [cx, cy, r] = list(
          w.shape.split("|")[0].replace("Ellipse ", ""),
        ).map(Number);
        into = new K.Group({
          x: num(w.x),
          y: num(w.y),
          clipFunc: (c) => c.arc(cx, cy, r, 0, 7),
        });
        layer.add(into);
      }
      into.add(i);
    },
    Rotator(m, b) {
      layer.add(
        new K.Image({
          image: env.images[m.imagename],
          x: b.x + b.w / 2,
          y: b.y + b.h / 2,
          offsetX: num(m.offsetx),
          offsetY: num(m.offsety),
          rotation: env.values[m.name] * 360,
        }),
      );
    },
    Bar(m, b) {
      layer.add(new K.Rect({ ...at(b), fill: color(m.solidcolor) }));
      layer.add(
        new K.Rect({
          ...at(b),
          width: b.w * env.values[m.name],
          fill: color(m.barcolor),
        }),
      );
    },
  };
  for (const m of skin.meters)
    if (skin.meters.every((x) => x.container !== m.name))
      add[m.meter](m, box(g, m, env));
  stage.add(layer);
  layer.draw();
}

export function svgNative(host, skin, env) {
  const NS = "http://www.w3.org/2000/svg";
  const g = document.createElement("canvas").getContext("2d");
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const url = (i) => i.dataset.url;
  let defs = "";
  let body = "";
  for (const m of skin.meters) {
    const b = box(g, m, env);
    const r = (x, y, w, h, f, more = "") =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${more}/>`;
    if (m.meter === "String") {
      const p = m.padding ? list(m.padding).map(Number) : [0, 0, 0, 0];
      const px = num(m.fontsize) * PT;
      if (m.solidcolor) body += r(b.x, b.y, b.w, b.h, color(m.solidcolor));
      const [x, y] = [b.x + p[0], b.y + p[1]];
      if (m.w)
        body += `<foreignObject x="${x}" y="${y}" width="${num(m.w)}" height="${num(m.h)}"><div xmlns="http://www.w3.org/1999/xhtml" style="font:${px}px '${m.fontface}';line-height:normal;color:${color(m.fontcolor)};display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;text-rendering:geometricPrecision">${esc(m.text)}</div></foreignObject>`;
      else {
        g.font = `${px}px "${m.fontface}"`;
        const base = y + g.measureText("x").fontBoundingBoxAscent;
        const t = (d, f) =>
          `<text x="${x + d}" y="${base + d}" fill="${f}" font-family="${m.fontface}" font-size="${px}" text-rendering="geometricPrecision">${esc(m.text)}</text>`;
        body += `<g transform="rotate(${num(m.angle) * DEG} ${x} ${y})">${m.stringeffect ? t(1, color(m.fonteffectcolor)) : ""}${t(0, color(m.fontcolor))}</g>`;
      }
    } else if (m.meter === "Shape") {
      const def = m.shape.split("|")[0].trim();
      const n = list(def.replace(/^\w+ /, "")).map(Number);
      if (def.startsWith("Rect"))
        body += r(
          b.x + n[0],
          b.y + n[1],
          n[2],
          n[3],
          color(mod(m, "Fill Color")),
          `rx="${n[4]}" stroke="${color(mod(m, "Stroke Color"))}" stroke-width="${num(mod(m, "StrokeWidth"))}" transform="rotate(${num(mod(m, "Rotate"))} ${b.x + n[0] + n[2] / 2} ${b.y + n[1] + n[3] / 2})"`,
        );
      else
        defs += `<clipPath id="${m.name}"><ellipse cx="${n[0]}" cy="${n[1]}" rx="${n[2]}" ry="${n[3] || n[2]}"/></clipPath>`;
    } else if (m.meter === "Image") {
      let extra = "";
      if (m.imagetint) {
        const k = m.imagetint.split(",").map((v) => v / 255);
        defs += `<filter id="t${m.name}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix values="${k[0]} 0 0 0 0 0 ${k[1]} 0 0 0 0 0 ${k[2]} 0 0 0 0 0 1 0"/></filter>`;
        extra = `filter="url(#t${m.name})"`;
      }
      const i = `<image href="${url(env.images[m.imagename])}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" preserveAspectRatio="none" ${extra}/>`;
      const w = skin.meters.find((x) => x.name === m.container);
      body += w
        ? `<g transform="translate(${num(w.x)} ${num(w.y)})"><g clip-path="url(#${w.name})">${i}</g></g>`
        : i;
    } else if (m.meter === "Rotator") {
      const i = env.images[m.imagename];
      body += `<g transform="translate(${b.x + b.w / 2} ${b.y + b.h / 2}) rotate(${env.values[m.name] * 360})"><image href="${url(i)}" x="${-num(m.offsetx)}" y="${-num(m.offsety)}" width="${i.width}" height="${i.height}"/></g>`;
    } else if (m.meter === "Bar") {
      body +=
        r(b.x, b.y, b.w, b.h, color(m.solidcolor)) +
        r(b.x, b.y, b.w * env.values[m.name], b.h, color(m.barcolor));
    }
  }
  host.innerHTML = `<svg xmlns="${NS}" width="${skin.width}" height="${skin.height}" style="display:block"><defs>${defs}</defs>${body}</svg>`;
}

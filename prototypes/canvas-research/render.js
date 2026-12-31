// Draws Rainmeter meters with plain Canvas 2D, following the rules in the
// Rainmeter manual. Throwaway prototype: it shows the size of the job, it is
// not the final code. `env` = { images: {path: img}, values: {meter: 0..1},
// texts: {meter: "15:15"} } stands in for live measures.
import { list, num } from "./ini.js";

const RAD = Math.PI / 180;
// Position and size options are whole numbers in Rainmeter; fractions are cut.
const int = (v, d = 0) => Math.trunc(num(v, d));

export function color(value, fallback = "0,0,0,255") {
  const [r, g, b, a = 255] = (value || fallback).split(",").map((x) => num(x));
  return `rgba(${r},${g},${b},${a / 255})`;
}

function padding(m) {
  const [l = 0, t = 0, r = 0, b = 0] = m.padding
    ? list(m.padding).map((x) => num(x))
    : [];
  return { l, t, r, b };
}

// ---- String -----------------------------------------------------------------

function font(m) {
  const style = (m.stringstyle || "normal").toLowerCase();
  const weight = m.fontweight || (style.includes("bold") ? 700 : 400);
  // FontSize is in points at 96 DPI: 1 pt = 4/3 px.
  const px = num(m.fontsize, 10) * (4 / 3);
  return `${style.includes("italic") ? "italic " : ""}${weight} ${px}px "${m.fontface || "Arial"}"`;
}

function ellipsize(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  while (text && ctx.measureText(text + "…").width > width)
    text = text.slice(0, -1);
  return text + "…";
}

function layoutString(ctx, m, env) {
  ctx.font = font(m);
  ctx.textRendering = "geometricPrecision"; // unrounded letter widths, like DirectWrite
  let text = env.texts?.[m.name] ?? (m.text ?? "").replace(/#CRLF#/gi, "\n");
  const cased = { upper: text.toUpperCase(), lower: text.toLowerCase() };
  text = cased[(m.stringcase || "").toLowerCase()] ?? text;
  const f = ctx.measureText("x");
  const line = f.fontBoundingBoxAscent + f.fontBoundingBoxDescent;
  const pad = padding(m);
  let lines = text.split("\n");
  if (m.clipstring === "1" && m.w) {
    const width = int(m.w);
    const rows = m.h ? Math.max(1, Math.floor((int(m.h) + 2) / line)) : 1;
    const wrapped = [];
    for (const l of lines) {
      let cur = "";
      for (const word of l.split(" ")) {
        const next = cur ? `${cur} ${word}` : word;
        if (cur && ctx.measureText(next).width > width) {
          wrapped.push(cur);
          cur = word;
        } else cur = next;
      }
      wrapped.push(cur);
    }
    lines = wrapped.slice(0, rows);
    if (rows < wrapped.length)
      lines[rows - 1] = wrapped.slice(rows - 1).join(" ");
    lines = lines.map((l) => ellipsize(ctx, l, width));
  }
  const textW = Math.ceil(
    Math.max(...lines.map((l) => ctx.measureText(l).width)),
  );
  const w = (m.w ? int(m.w) : textW) + pad.l + pad.r;
  const h = (m.h ? int(m.h) : Math.ceil(line * lines.length)) + pad.t + pad.b;
  const align = (m.stringalign || "left").toLowerCase();
  const ax = align.startsWith("center")
    ? 0.5
    : align.startsWith("right")
      ? 1
      : 0;
  const tail = align.replace(/^(left|center|right)/, "");
  const ay = tail === "center" ? 0.5 : tail === "bottom" ? 1 : 0;
  return { lines, line, ascent: f.fontBoundingBoxAscent, w, h, ax, ay, pad };
}

function drawString(ctx, m, env, b) {
  const s = layoutString(ctx, m, env);
  const x0 = b.x + s.pad.l;
  const y0 = b.y + s.pad.t;
  const w = s.w - s.pad.l - s.pad.r;
  const h = s.h - s.pad.t - s.pad.b;
  const ax = x0 + w * s.ax;
  ctx.save();
  if (num(m.angle)) {
    // Text turns around its X/Y anchor, not around its middle.
    ctx.translate(ax, y0);
    ctx.rotate(num(m.angle));
    ctx.translate(-ax, -y0);
  }
  if (m.clipstring === "1") {
    ctx.beginPath();
    ctx.rect(x0, y0, w, h);
    ctx.clip();
  }
  ctx.textAlign = ["left", "center", "right"][s.ax * 2];
  ctx.textBaseline = "alphabetic";
  const top = y0 + (h - s.line * s.lines.length) * s.ay + s.ascent;
  const paint = (dx, dy, fill) => {
    ctx.fillStyle = fill;
    s.lines.forEach((l, i) => ctx.fillText(l, ax + dx, top + i * s.line + dy));
  };
  const effect = (m.stringeffect || "").toLowerCase();
  const fx = color(m.fonteffectcolor);
  if (effect === "shadow") paint(1, 1, fx);
  if (effect === "border")
    for (const [x, y] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ])
      paint(x, y, fx);
  paint(0, 0, color(m.fontcolor));
  ctx.restore();
}

// ---- Image, Rotator, Bar ----------------------------------------------------

const surface = (w, h) =>
  new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));

/** General image options, applied before the meter resizes the picture. */
function prepareImage(m, env) {
  let img = env.images?.[m.imagename];
  if (!img) return null;
  if (m.imagecrop) {
    const [x, y, w, h, origin = 1] = list(m.imagecrop).map((v) => num(v));
    const ox = [0, 0, 1, 1, 0, 0.5][origin] * img.width;
    const oy = [0, 0, 0, 1, 1, 0.5][origin] * img.height;
    const c = surface(w, h);
    c.getContext("2d").drawImage(img, -(ox + x), -(oy + y));
    img = c;
  }
  const flip = (m.imageflip || "none").toLowerCase();
  const angle = num(m.imagerotate) * RAD;
  if (flip !== "none" || angle) {
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const c = surface(
      img.width * cos + img.height * sin,
      img.width * sin + img.height * cos,
    );
    const g = c.getContext("2d");
    g.translate(c.width / 2, c.height / 2);
    g.rotate(angle);
    g.scale(
      /horizontal|both/.test(flip) ? -1 : 1,
      /vertical|both/.test(flip) ? -1 : 1,
    );
    g.drawImage(img, -img.width / 2, -img.height / 2);
    img = c;
  }
  const [r = 255, g = 255, b = 255, a = 255] = m.imagetint
    ? list(m.imagetint).map((v) => num(v))
    : [];
  const alpha = num(m.imagealpha, a);
  const grey = m.greyscale === "1";
  if (grey || alpha < 255 || r + g + b < 765) {
    const c = surface(img.width, img.height);
    const k = c.getContext("2d");
    k.drawImage(img, 0, 0);
    // Pixel by pixel: blend modes would paint the tint into soft edges.
    const px = k.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < px.data.length; i += 4) {
      let [pr, pg, pb, pa] = px.data.subarray(i, i + 4);
      if (grey) pr = pg = pb = 0.299 * pr + 0.587 * pg + 0.114 * pb;
      px.data.set(
        [(pr * r) / 255, (pg * g) / 255, (pb * b) / 255, (pa * alpha) / 255],
        i,
      );
    }
    k.putImageData(px, 0, 0);
    img = c;
  }
  return img;
}

function drawImage(ctx, m, env, b) {
  const img = prepareImage(m, env);
  if (!img) return;
  let { x, y, w, h } = b;
  let [sx, sy, sw, sh] = [0, 0, img.width, img.height];
  const wide = sw / sh > w / h;
  if (m.preserveaspectratio === "1") {
    const k = wide ? w / sw : h / sh;
    x += (w - sw * k) / 2;
    y += (h - sh * k) / 2;
    w = sw * k;
    h = sh * k;
  } else if (m.preserveaspectratio === "2") {
    const k = wide ? h / sh : w / sw;
    [sx, sy] = [(sw - w / k) / 2, (sh - h / k) / 2];
    [sw, sh] = [w / k, h / k];
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawRotator(ctx, m, env, b) {
  const img = prepareImage(m, env);
  if (!img) return;
  // W/H only place the centre of rotation. The picture keeps its own size.
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.rotate(
    num(m.startangle) +
      num(m.rotationangle, 2 * Math.PI) * (env.values?.[m.name] ?? 0),
  );
  ctx.drawImage(img, -num(m.offsetx), -num(m.offsety));
  ctx.restore();
}

function drawBar(ctx, m, env, b) {
  const v = Math.min(1, Math.max(0, env.values?.[m.name] ?? 0));
  const across =
    (m.barorientation || "vertical").toLowerCase() === "horizontal";
  const flip = m.flip === "1";
  ctx.fillStyle = color(m.barcolor, "0,128,0,255");
  if (across) ctx.fillRect(flip ? b.x + b.w * (1 - v) : b.x, b.y, b.w * v, b.h);
  else ctx.fillRect(b.x, flip ? b.y : b.y + b.h * (1 - v), b.w, b.h * v);
}

// ---- Shape ------------------------------------------------------------------

function shapePath(m, kind, args) {
  const p = new Path2D();
  const n = list(args).map((v) => num(v));
  let box = [0, 0, 0, 0]; // left, top, right, bottom
  if (kind === "rectangle") {
    const [x, y, w, h, rx = 0, ry = rx] = n;
    p.roundRect(x, y, w, h, { x: rx, y: ry });
    box = [x, y, x + w, y + h];
  } else if (kind === "ellipse") {
    const [x, y, rx, ry = rx] = n;
    p.ellipse(x, y, rx, ry, 0, 0, 7);
    box = [x - rx, y - ry, x + rx, y + ry];
  } else {
    const pts = [];
    let steps = [];
    if (kind === "line")
      steps = [`LineTo ${n[0]},${n[1]}`, `LineTo ${n[2]},${n[3]}`];
    else if (kind.startsWith("path")) steps = m[args.toLowerCase()].split("|");
    steps.forEach((step, i) => {
      const [, word, rest] = step.trim().match(/^([A-Za-z]*)\s*(.*)$/);
      const q = list(rest).map((v) => num(v));
      if (word.toLowerCase() === "closepath")
        return q[0] === 1 && p.closePath();
      if (word.toLowerCase() === "curveto") {
        if (q.length > 4) p.bezierCurveTo(q[2], q[3], q[4], q[5], q[0], q[1]);
        else p.quadraticCurveTo(q[2], q[3], q[0], q[1]);
      } else if (i === 0) p.moveTo(q[0], q[1]);
      else p.lineTo(q[0], q[1]);
      pts.push(q);
    });
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  return { path: p, box };
}

function parseShapes(m) {
  const out = [];
  for (let i = 1; m[i === 1 ? "shape" : `shape${i}`]; i++) {
    const [def, ...mods] = m[i === 1 ? "shape" : `shape${i}`]
      .split("|")
      .map((s) => s.trim());
    const [, kind, args] = def.match(/^(\w+)\s*(.*)$/);
    const { path, box } = shapePath(m, kind.toLowerCase(), args);
    const s = { path, box, fill: "white", stroke: "black", width: 1, ops: [] };
    for (const mod of mods) {
      const [, word, rest] = mod.match(
        /^(StrokeWidth|\w+(?: Color)?)\s*(.*)$/i,
      );
      const key = word.toLowerCase();
      if (key === "fill color") s.fill = color(rest);
      else if (key === "stroke color") s.stroke = color(rest);
      else if (key === "strokewidth") s.width = num(rest);
      else s.ops.push([key, list(rest).map((v) => num(v))]);
    }
    const [l, t, r, b] = box;
    s.matrix = new DOMMatrix();
    for (const [op, a] of s.ops) {
      const [cx, cy] = [(l + r) / 2, (t + b) / 2]; // default anchor: the shape's middle
      let k = new DOMMatrix();
      if (op === "rotate")
        k = k.translate(cx, cy).rotate(a[0]).translate(-cx, -cy);
      if (op === "scale")
        k = k.translate(cx, cy).scale(a[0], a[1]).translate(-cx, -cy);
      if (op === "offset") k = k.translate(a[0], a[1]);
      s.matrix = k.multiply(s.matrix);
    }
    out.push(s);
  }
  return out;
}

function drawShapes(ctx, m, env, b) {
  for (const s of parseShapes(m)) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const { a, b: b1, c, d, e, f } = s.matrix;
    ctx.transform(a, b1, c, d, e, f);
    ctx.fillStyle = s.fill;
    ctx.fill(s.path);
    if (s.width > 0) {
      ctx.lineWidth = s.width;
      ctx.strokeStyle = s.stroke;
      ctx.stroke(s.path);
    }
    ctx.restore();
  }
}

// ---- Any meter --------------------------------------------------------------

const DRAW = {
  string: drawString,
  image: drawImage,
  rotator: drawRotator,
  bar: drawBar,
  shape: drawShapes,
};

/** The meter's box in skin coordinates: what selection handles go around. */
export function box(ctx, m, env) {
  let [x, y, w, h] = [int(m.x), int(m.y), int(m.w), int(m.h)];
  const kind = m.meter.toLowerCase();
  if (kind === "string") {
    const s = layoutString(ctx, m, env);
    [w, h] = [s.w, s.h];
    x -= Math.trunc(w * s.ax);
    y -= Math.trunc(h * s.ay);
  } else if (kind === "shape" && !m.w) {
    for (const s of parseShapes(m)) {
      const [l, t, r, b] = s.box;
      for (const [px, py] of [
        [l, t],
        [r, t],
        [l, b],
        [r, b],
      ]) {
        const p = s.matrix.transformPoint({ x: px, y: py });
        w = Math.max(w, Math.ceil(p.x + s.width / 2));
        h = Math.max(h, Math.ceil(p.y + s.width / 2));
      }
    }
  } else if ((kind === "image" || kind === "rotator") && !(m.w && m.h)) {
    const img = prepareImage(m, env);
    if (img && kind === "image") {
      if (m.w) h = Math.trunc((w * img.height) / img.width);
      else if (m.h) w = Math.trunc((h * img.width) / img.height);
      else [w, h] = [img.width, img.height];
    }
  }
  return { x, y, w, h };
}

export function drawMeter(ctx, m, env, at = box(ctx, m, env)) {
  if (m.hidden === "1") return;
  ctx.save();
  if (m.transformationmatrix)
    ctx.transform(...m.transformationmatrix.split(";").map((v) => num(v)));
  if (m.solidcolor) {
    ctx.fillStyle = color(m.solidcolor);
    ctx.fillRect(at.x, at.y, at.w, at.h);
  }
  DRAW[m.meter.toLowerCase()]?.(ctx, m, env, at);
  ctx.restore();
}

/** One thing on the canvas: a meter, or a container with its contents. */
export function drawUnit(ctx, m, skin, env, at = box(ctx, m, env)) {
  const inside = skin.meters.filter(
    (c) => c.container?.toLowerCase() === m.name.toLowerCase(),
  );
  if (!inside.length) return drawMeter(ctx, m, env, at);
  // A container is a stencil: contents show only where it has solid pixels.
  const k = ctx.getTransform();
  const zoom = Math.hypot(k.a, k.b);
  const layer = () => {
    const g = surface(at.w * zoom, at.h * zoom).getContext("2d");
    g.scale(zoom, zoom);
    return g;
  };
  const content = layer();
  for (const c of inside) drawMeter(content, c, env);
  const stencil = layer();
  drawMeter(stencil, m, env, { ...at, x: 0, y: 0 });
  content.resetTransform();
  content.globalCompositeOperation = "destination-in";
  content.drawImage(stencil.canvas, 0, 0);
  ctx.drawImage(
    content.canvas,
    at.x,
    at.y,
    content.canvas.width / zoom,
    content.canvas.height / zoom,
  );
}

export function drawSkin(ctx, skin, env) {
  for (const m of skin.meters) if (!m.container) drawUnit(ctx, m, skin, env);
}

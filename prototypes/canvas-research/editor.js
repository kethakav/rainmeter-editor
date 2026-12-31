// Selection, dragging, resize / rotate / pivot handles, snapping, text editing
// and undo, written for Rainmeter meters. Edits go straight into the meter's
// options, so what is saved and exported is what is shown. Throwaway prototype.
import { list, num } from "./ini.js";
import { box, drawSkin } from "./render.js";

const HANDLE = 9;
const SNAP = 5;

export function createEditor(canvas, skin, env, onChange = () => {}) {
  const ctx = canvas.getContext("2d");
  const ratio = devicePixelRatio || 1;
  const view = { zoom: 1, x: 0, y: 0 };
  let selected = null;
  let drag = null;
  let guides = [];
  const past = [];
  const save = () => past.push(JSON.stringify(skin.meters));
  const units = () => skin.meters.filter((m) => !m.container);

  function handles(m) {
    const b = box(ctx, m, env);
    const kind = m.meter.toLowerCase();
    const out = [];
    const sized = kind !== "shape" && !(kind === "string" && !m.w);
    if (sized)
      for (const [hx, hy] of [
        [0, 0],
        [0.5, 0],
        [1, 0],
        [1, 0.5],
        [1, 1],
        [0.5, 1],
        [0, 1],
        [0, 0.5],
      ])
        out.push({
          role: "size",
          hx,
          hy,
          x: b.x + b.w * hx,
          y: b.y + b.h * hy,
        });
    if (kind === "string" || kind === "shape")
      out.push({ role: "turn", x: b.x + b.w / 2, y: b.y - 22 / view.zoom });
    if (kind === "rotator")
      out.push({ role: "pivot", x: b.x + b.w / 2, y: b.y + b.h / 2 });
    // Turned text: its handles turn with it, around its own anchor.
    const a = kind === "string" ? num(m.angle) : 0;
    const ax = num(m.x),
      ay = b.y;
    const turn = (p) => {
      const [dx, dy] = [p.x - ax, p.y - ay];
      return {
        ...p,
        x: ax + dx * Math.cos(a) - dy * Math.sin(a),
        y: ay + dx * Math.sin(a) + dy * Math.cos(a),
      };
    };
    const frame = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].map(([x, y]) => turn({ x: b.x + b.w * x, y: b.y + b.h * y }));
    return { box: b, frame, points: out.map(turn), turnAt: [ax, ay], angle: a };
  }

  function draw() {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(
      ratio * view.zoom,
      0,
      0,
      ratio * view.zoom,
      ratio * view.x,
      ratio * view.y,
    );
    drawSkin(ctx, skin, env);
    ctx.lineWidth = 1 / view.zoom;
    ctx.strokeStyle = "#f43f8e";
    for (const [axis, v] of guides) {
      ctx.beginPath();
      if (axis === "x") (ctx.moveTo(v, 0), ctx.lineTo(v, skin.height));
      else (ctx.moveTo(0, v), ctx.lineTo(skin.width, v));
      ctx.stroke();
    }
    if (!selected) return;
    const h = handles(selected);
    ctx.strokeStyle = "#2f7bff";
    ctx.lineWidth = 1.5 / view.zoom;
    ctx.beginPath();
    h.frame.forEach((p, i) =>
      i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y),
    );
    ctx.closePath();
    ctx.stroke();
    for (const p of h.points) {
      const r = HANDLE / 2 / view.zoom;
      ctx.fillStyle = p.role === "pivot" ? "#f43f8e" : "#fff";
      ctx.beginPath();
      if (p.role === "size") ctx.rect(p.x - r, p.y - r, r * 2, r * 2);
      else ctx.arc(p.x, p.y, r * 1.2, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
  }

  const toSkin = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - view.x) / view.zoom,
      y: (e.clientY - r.top - view.y) / view.zoom,
    };
  };

  function hit(p) {
    return units()
      .toReversed()
      .find((m) => {
        const h = handles(m);
        // Undo the text's turn, then test its plain box.
        const [dx, dy] = [p.x - h.turnAt[0], p.y - h.turnAt[1]];
        const x =
          h.turnAt[0] + dx * Math.cos(-h.angle) - dy * Math.sin(-h.angle);
        const y =
          h.turnAt[1] + dx * Math.sin(-h.angle) + dy * Math.cos(-h.angle);
        return (
          x >= h.box.x &&
          x <= h.box.x + h.box.w &&
          y >= h.box.y &&
          y <= h.box.y + h.box.h
        );
      });
  }

  /** Nearest edge or middle of the skin and the other meters. */
  function snap(axis, edges) {
    const [pos, size, full] =
      axis === "x" ? ["x", "w", skin.width] : ["y", "h", skin.height];
    const targets = [0, full / 2, full];
    for (const m of units()) {
      if (m === selected) continue;
      const b = box(ctx, m, env);
      targets.push(b[pos], b[pos] + b[size] / 2, b[pos] + b[size]);
    }
    let best = null;
    for (const t of targets)
      for (const e of edges)
        if (
          Math.abs(t - e) <= SNAP / view.zoom &&
          (!best || Math.abs(t - e) < Math.abs(best.by))
        )
          best = { by: t - e, line: t };
    if (best) guides.push([axis, best.line]);
    return best?.by ?? 0;
  }

  function down(e) {
    const p = toSkin(e);
    canvas.setPointerCapture(e.pointerId);
    // Fingers get a bigger target than a mouse.
    const reach = (e.pointerType === "touch" ? 22 : 8) / view.zoom;
    const grip =
      selected &&
      handles(selected)
        .points.map((h) => ({ h, d: Math.hypot(h.x - p.x, h.y - p.y) }))
        .filter((c) => c.d <= reach)
        .sort((a, b) => a.d - b.d)[0]?.h;
    if (!grip) selected = hit(p) ?? null;
    if (selected) {
      save();
      drag = {
        p,
        grip,
        start: { ...selected },
        box: box(ctx, selected, env),
        moved: false,
      };
    }
    draw();
    onChange(selected);
  }

  function move(e) {
    if (!drag) return;
    const p = toSkin(e);
    const m = selected;
    const s = drag.start;
    const [dx, dy] = [p.x - drag.p.x, p.y - drag.p.y];
    guides = [];
    drag.moved = true;
    const b = drag.box;
    if (!drag.grip) {
      const sx = snap("x", [b.x + dx, b.x + b.w / 2 + dx, b.x + b.w + dx]);
      const sy = snap("y", [b.y + dy, b.y + b.h / 2 + dy, b.y + b.h + dy]);
      m.x = String(Math.round(num(s.x) + dx + sx));
      m.y = String(Math.round(num(s.y) + dy + sy));
    } else if (drag.grip.role === "size") {
      const { hx, hy } = drag.grip;
      const pad = m.padding ? list(m.padding).map((v) => num(v)) : [0, 0, 0, 0];
      const side = (axis, h, d) => {
        if (h === 0.5) return;
        const [pos, size, pads] =
          axis === "x"
            ? ["x", "w", pad[0] + pad[2]]
            : ["y", "h", pad[1] + pad[3]];
        const edge = b[pos] + b[size] * h + d;
        const by = d + snap(axis, [edge]);
        const next = Math.max(1, Math.round(b[size] + (h ? by : -by)));
        m[size] = String(Math.max(1, next - pads));
        if (!h) m[pos] = String(Math.round(num(s[pos]) + b[size] - next));
      };
      side("x", hx, dx);
      side("y", hy, dy);
    } else if (drag.grip.role === "turn") {
      if (m.meter.toLowerCase() === "string") {
        const [ax, ay] = [num(m.x), b.y];
        const a =
          num(s.angle) +
          Math.atan2(p.y - ay, p.x - ax) -
          Math.atan2(drag.p.y - ay, drag.p.x - ax);
        m.angle = a.toFixed(4);
      } else {
        const a = Math.round(
          Math.atan2(p.y - (b.y + b.h / 2), p.x - (b.x + b.w / 2)) *
            (180 / Math.PI) +
            90,
        );
        m.shape =
          s.shape.replace(/\s*\|\s*Rotate [^|]*/i, "") + ` | Rotate ${a}`;
      }
    } else if (drag.grip.role === "pivot") {
      // Moves the turning point and keeps the picture where it is.
      const a =
        num(s.startangle) +
        num(s.rotationangle, 2 * Math.PI) * (env.values?.[m.name] ?? 0);
      m.x = String(Math.round(num(s.x) + dx));
      m.y = String(Math.round(num(s.y) + dy));
      m.offsetx = (
        num(s.offsetx) +
        dx * Math.cos(-a) -
        dy * Math.sin(-a)
      ).toFixed(1);
      m.offsety = (
        num(s.offsety) +
        dx * Math.sin(-a) +
        dy * Math.cos(-a)
      ).toFixed(1);
    }
    draw();
    onChange(selected);
  }

  function up() {
    if (drag && !drag.moved) past.pop();
    drag = null;
    guides = [];
    draw();
  }

  /** Double-click text: an ordinary text field laid over the meter. */
  function editText() {
    if (selected?.meter.toLowerCase() !== "string") return;
    const m = selected;
    const b = box(ctx, m, env);
    const area = document.createElement("textarea");
    area.value = (m.text ?? "").replace(/#CRLF#/gi, "\n");
    area.style.cssText = `position:absolute;left:${view.x + b.x * view.zoom}px;top:${view.y + b.y * view.zoom}px;min-width:${b.w * view.zoom + 24}px;height:${b.h * view.zoom + 8}px;font:${num(m.fontsize) * (4 / 3) * view.zoom}px "${m.fontface}";transform:rotate(${num(m.angle)}rad);transform-origin:0 0`;
    canvas.parentElement.append(area);
    area.focus();
    save();
    area.oninput = () => {
      m.text = area.value.replace(/\n/g, "#CRLF#");
      draw();
    };
    area.onblur = () => (area.remove(), onChange(m));
  }

  canvas.style.touchAction = "none";
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("dblclick", editText);
  draw();
  return {
    draw,
    view,
    editText,
    get selected() {
      return selected;
    },
    select(name) {
      selected = skin.meters.find((m) => m.name === name) ?? null;
      draw();
    },
    undo() {
      if (!past.length) return;
      const name = selected?.name;
      skin.meters = JSON.parse(past.pop());
      this.select(name);
      onChange(selected);
    },
    handles: () => selected && handles(selected),
  };
}

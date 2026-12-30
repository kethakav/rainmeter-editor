// Reads a skin .ini into meters. Only what the prototype needs.

/** Evaluates "12", "(50 * 1.0)" and "(3+4)/2". No eval. */
export function num(text, fallback = 0) {
  const t = String(text ?? "").match(/\d*\.?\d+(?:e[-+]?\d+)?|[-+*/()]/gi);
  if (!t) return fallback;
  let i = 0;
  const atom = () => {
    const k = t[i++];
    if (k === "-") return -atom();
    if (k === "+") return atom();
    if (k !== "(") return parseFloat(k);
    const v = sum();
    i++;
    return v;
  };
  const product = () => {
    let v = atom();
    while (t[i] === "*" || t[i] === "/")
      v = t[i++] === "*" ? v * atom() : v / atom();
    return v;
  };
  const sum = () => {
    let v = product();
    while (t[i] === "+" || t[i] === "-")
      v = t[i++] === "+" ? v + product() : v - product();
    return v;
  };
  const v = sum();
  return Number.isFinite(v) ? v : fallback;
}

/** Splits on commas that are not inside parentheses. */
export function list(text) {
  const out = [""];
  let depth = 0;
  for (const c of text) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && !depth) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

export function parseIni(source) {
  const sections = [];
  for (const line of source.split(/\r?\n/)) {
    const head = line.match(/^\s*\[(.+)\]\s*$/);
    if (head) sections.push({ name: head[1] });
    else if (/^\s*[^;\s=][^=]*=/.test(line) && sections.length) {
      const at = line.indexOf("=");
      sections.at(-1)[line.slice(0, at).trim().toLowerCase()] = line
        .slice(at + 1)
        .trim();
    }
  }
  const vars = sections.find((s) => s.name.toLowerCase() === "variables") ?? {};
  for (const s of sections)
    for (const k of Object.keys(s))
      if (k !== "name")
        s[k] = s[k].replace(/#(\w+)#/g, (m, v) => vars[v.toLowerCase()] ?? m);
  const skin = sections.find((s) => s.name.toLowerCase() === "rainmeter") ?? {};
  return {
    width: num(skin.skinwidth, 400),
    height: num(skin.skinheight, 300),
    meters: sections.filter((s) => s.meter),
  };
}

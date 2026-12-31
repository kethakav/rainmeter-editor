// Layer names: the automatic ones ("Text3"), copies, and the section names that
// exported skins use for them.
import type { Meter } from "@/meters";
import type { ShapeSubType } from "@/types/layers";

const SHAPES: Record<ShapeSubType, string> = {
  rect: "Rectangle",
  circle: "Circle",
  triangle: "Triangle",
  line: "Line",
};

/** "Text", "Rectangle", ...: automatic names are this and a number. */
export const typeLabel = (meter: Meter) =>
  meter.type === "shape"
    ? SHAPES[meter.shape]
    : meter.type[0].toUpperCase() + meter.type.slice(1);

/** The number in an automatic name; null for names the user chose. */
export function automaticNumber(name: string, meter: Meter): number | null {
  const label = typeLabel(meter);
  const digits = name.startsWith(label) ? name.slice(label.length) : "";
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/** For the layer list: "Text3" is shown as "Text 3". */
export const displayName = (name: string, meter: Meter) =>
  automaticNumber(name, meter) === null
    ? name
    : name.replace(/\d+$/, (digits) => ` ${digits}`);

/** Name for a copy: "Clock" gives "Clock copy", then "Clock copy 2". */
export function copyName(name: string, taken: string[]): string {
  const base = `${name.replace(/ copy( \d+)?$/, "")} copy`;
  let result = base;
  for (let n = 2; taken.includes(result); n++) result = `${base} ${n}`;
  return result;
}

const RESERVED = ["rainmeter", "metadata", "variables"];

/**
 * Hands out a section name for each layer. Rainmeter ignores case in section
 * names, needs them to be unique, and can't use every character in formulas, so
 * only letters, digits and "_" are kept.
 */
export function createSectionNamer() {
  const taken = new Set(RESERVED);
  return (name: string, meter: Meter): string => {
    let base = name.replace(/[^A-Za-z0-9_]/g, "");
    if (!/[A-Za-z]/.test(base[0] ?? "")) base = typeLabel(meter) + base;
    // A layer called "MeasureX" could meet the measure of a layer called "X".
    if (/^measure/i.test(base)) base = `Layer${base}`;
    let result = base;
    for (let n = 2; taken.has(result.toLowerCase()); n++) {
      result = `${base}_${n}`;
    }
    taken.add(result.toLowerCase());
    return result;
  };
}

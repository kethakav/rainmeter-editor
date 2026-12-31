// Colors are stored as "#rrggbb" plus an opacity from 0 to 1.

export function channels(hex: string): [number, number, number] {
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0;
  return [n >> 16, (n >> 8) & 255, n & 255];
}

/** For the canvas. */
export const cssColor = (hex: string, opacity: number) =>
  `rgba(${channels(hex).join(",")},${opacity})`;

/** Rainmeter's "R,G,B,A", all 0-255. */
export const rainmeterColor = (hex: string, opacity: number) =>
  [...channels(hex), Math.round(opacity * 255)].join(",");

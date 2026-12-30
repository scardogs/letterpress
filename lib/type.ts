import data from "./type-data.json";

/** Everything on the bed is measured in quarter-picas, so positions stay whole numbers. */
export const Q = 4;
/** The sheet: 48 by 60 picas, which is 8 by 10 inches. */
export const SHEET = { w: 48 * Q, h: 60 * Q };

/** Wood type is sized in lines. One line is one pica. */
export const SIZES = [3, 6, 10, 16, 24, 36] as const;
export type Size = (typeof SIZES)[number];

export const FACES = [
  { id: "gothic", name: "League Gothic", kind: "Condensed", note: "Tall and narrow. Gets a long word across the sheet." },
  { id: "fat", name: "Ultra", kind: "Fat slab", note: "Very wide and very loud. Four letters will fill a line." },
  { id: "tuscan", name: "Sancreek", kind: "Tuscan", note: "Split feet and spurs, the circus end of the case." },
  { id: "ornament", name: "Ornaments", kind: "Ornaments", note: "Rules, stars, suns and other things that are not letters." },
] as const;
export type FaceId = (typeof FACES)[number]["id"];

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&!?.,'-$";
export const ORNAMENT_NAMES: Record<string, string> = {
  a: "Disc",
  b: "Star",
  c: "Burst",
  d: "Sunrise",
  e: "Moon",
  f: "Diamond",
  g: "Arrow",
  h: "Bolt",
  i: "Rule",
  j: "Double rule",
  k: "Wave",
  l: "Checker",
};
const ORNAMENTS = Object.keys(ORNAMENT_NAMES).join("");

export function charsOf(face: FaceId): string {
  return face === "ornament" ? ORNAMENTS : LETTERS;
}

export interface Glyph {
  /** Width on a body 1000 units high. */
  w: number;
  d: string;
}

export function glyphOf(face: FaceId, char: string): Glyph | undefined {
  const glyphs = data[face] as Record<string, Glyph>;
  return Object.hasOwn(glyphs, char) ? glyphs[char] : undefined;
}

/** Width of a sort in quarter-picas. */
export function widthOf(face: FaceId, char: string, size: Size): number {
  const glyph = glyphOf(face, char);
  return glyph ? Math.max(1, Math.round((glyph.w * size * Q) / 1000)) : 0;
}

const COUNTS: Record<string, number> = {};
for (const [chars, count] of [["E", 5], ["AIONRST", 4], ["LDHUCGMP", 3], ["JQXZ", 1]] as const) {
  for (const c of chars) COUNTS[c] = count;
}

/** How many of a sort one case holds. Common letters come in greater numbers, as they always have. */
export function countOf(face: FaceId, char: string): number {
  return face === "ornament" ? 3 : (COUNTS[char] ?? 2);
}

const POINT_NAMES: Record<string, string> = { "&": "Ampersand", "!": "Exclamation mark", "?": "Question mark", ".": "Full point", ",": "Comma", "'": "Apostrophe", "-": "Hyphen", $: "Dollar sign" };
export function nameOf(face: FaceId, char: string): string {
  if (face === "ornament") return ORNAMENT_NAMES[char] ?? char;
  return POINT_NAMES[char] ?? char;
}

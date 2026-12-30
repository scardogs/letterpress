export type RGB = readonly [number, number, number];

/** Inks are transparent, so one printed over another makes a third colour. */
export const INKS = [
  { id: "black", name: "Job black", rgb: [28, 25, 27], cmyk: [0.6, 0.5, 0.5, 1] },
  { id: "red", name: "Fire red", rgb: [232, 52, 36], cmyk: [0, 0.92, 0.95, 0] },
  { id: "blue", name: "Tram blue", rgb: [22, 112, 196], cmyk: [0.88, 0.48, 0, 0] },
  { id: "yellow", name: "Signal yellow", rgb: [255, 206, 10], cmyk: [0, 0.18, 0.98, 0] },
  { id: "green", name: "Billiard green", rgb: [14, 142, 88], cmyk: [0.86, 0.1, 0.8, 0.02] },
  { id: "pink", name: "Seaside pink", rgb: [255, 112, 158], cmyk: [0, 0.68, 0.1, 0] },
] as const satisfies readonly { id: string; name: string; rgb: RGB; cmyk: readonly [number, number, number, number] }[];
export type InkId = (typeof INKS)[number]["id"];
export const inkOf = (id: InkId) => INKS.find((ink) => ink.id === id) ?? INKS[0];

export const PAPERS = [
  { id: "white", name: "Poster white", rgb: [247, 247, 244] },
  { id: "salmon", name: "Salmon news", rgb: [250, 208, 184] },
  { id: "duck", name: "Duck egg", rgb: [200, 225, 219] },
  { id: "chip", name: "Chipboard", rgb: [193, 182, 163] },
] as const satisfies readonly { id: string; name: string; rgb: RGB }[];
export type PaperId = (typeof PAPERS)[number]["id"];
export const paperOf = (id: PaperId) => PAPERS.find((paper) => paper.id === id) ?? PAPERS[0];

export const css = (rgb: RGB) => `rgb(${rgb.join(" ")})`;

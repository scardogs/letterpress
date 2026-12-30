import { encodePrint, type Print } from "./code";
import { type Forme, type Piece, setLine } from "./forme";
import type { InkId, PaperId } from "./inks";
import { type FaceId, Q, type Size } from "./type";

type Item = { line: string; face: FaceId; size: Size; y: number } | { ornament: string; size: Size; x: number; y: number };

/** Builds a forme from lines and ornaments, with positions in picas. */
function compose(paper: PaperId, ...runs: [InkId, ...Item[]][]): Forme {
  let id = 1;
  return {
    paper,
    runs: runs.map(([ink, ...items]) => {
      const pieces: Piece[] = [];
      for (const item of items) {
        if ("ornament" in item) {
          pieces.push({ id: id++, face: "ornament", char: item.ornament, size: item.size, x: Math.round(item.x * Q), y: Math.round(item.y * Q) });
        } else {
          const result = setLine(item.line, item.face, item.size, pieces, Math.round(item.y * Q));
          if (!result.ok) throw new Error(`House print will not lock up. ${result.reason}`);
          for (const piece of result.pieces) pieces.push({ ...piece, id: id++ });
        }
      }
      return { ink, pieces };
    }),
  };
}

const PRINTS: { slug: string; print: Print }[] = [
  {
    slug: "good-news",
    print: {
      pull: { film: 13, bite: 5, number: 3 },
      forme: compose(
        "white",
        ["yellow", { ornament: "a", size: 36, x: 6, y: 2 }],
        ["red", { line: "GOOD", face: "gothic", size: 24, y: 11 }, { line: "NEWS", face: "fat", size: 10, y: 36 }, { line: "TRAVELS SLOWLY", face: "gothic", size: 6, y: 48 }],
      ),
    },
  },
  {
    slug: "last-tram",
    print: {
      pull: { film: 11, bite: 4, number: 7 },
      forme: compose(
        "duck",
        ["pink", { ornament: "e", size: 36, x: 8, y: 1 }],
        ["blue", { line: "LAST", face: "tuscan", size: 16, y: 22 }, { line: "TRAM", face: "tuscan", size: 16, y: 38 }, { line: "HOME AT TEN", face: "gothic", size: 3, y: 55 }],
      ),
    },
  },
  {
    slug: "swim",
    print: {
      pull: { film: 9, bite: 6, number: 12 },
      forme: compose(
        "white",
        ["blue", { ornament: "k", size: 10, x: 4, y: 34 }, { ornament: "k", size: 10, x: 4, y: 41 + 3 }],
        ["pink", { ornament: "a", size: 24, x: 12, y: 24 }],
        ["black", { line: "SWIM", face: "gothic", size: 24, y: 3 }, { line: "BEFORE WORK", face: "gothic", size: 6, y: 28 }],
      ),
    },
  },
  {
    slug: "soup",
    print: {
      pull: { film: 14, bite: 3, number: 1 },
      forme: compose(
        "salmon",
        ["green", { ornament: "l", size: 24, x: 0, y: 36 }],
        ["red", { line: "SOUP", face: "fat", size: 10, y: 5 }, { line: "OF THE DAY", face: "tuscan", size: 6, y: 16 }, { line: "PEA!", face: "gothic", size: 24, y: 24 }],
      ),
    },
  },
  {
    slug: "dance",
    print: {
      pull: { film: 7, bite: 5, number: 21 },
      forme: compose(
        "chip",
        ["red", { ornament: "c", size: 36, x: 6, y: 12 }],
        ["black", { line: "BARN", face: "fat", size: 10, y: 6 }, { line: "DANCE", face: "tuscan", size: 10, y: 25 }, { line: "FRI 8", face: "gothic", size: 16, y: 40 }],
      ),
    },
  },
  {
    slug: "mind-the-gap",
    print: {
      pull: { film: 5, bite: 7, number: 34 },
      forme: compose(
        "white",
        ["green", { line: "YES", face: "gothic", size: 36, y: 3 }, { line: "AND?", face: "fat", size: 10, y: 45 }],
        ["yellow", { ornament: "h", size: 36, x: 9, y: 14 }],
      ),
    },
  },
];

export const HOUSE = PRINTS.map(({ slug, print }) => ({ slug, print, code: encodePrint(print) }));
export const STARTER = HOUSE[0].print.forme;

import { countPieces, type Forme, inspect, MAX_PIECES, MAX_RUNS, type Piece } from "./forme";
import { INKS, PAPERS } from "./inks";
import { charsOf, FACES, SIZES } from "./type";

/** How one sheet was printed. */
export interface Pull {
  /** Ink left on the rollers, 1 (nearly dry) to 15 (freshly inked). */
  film: number;
  /** How hard the type is pressed into the paper, 0 (kiss) to 7 (bite). */
  bite: number;
  /** Which sheet of the edition this is. Seeds the grain, so no two are alike. */
  number: number;
}
/** The state of the rollers, in words. */
export const filmWords = (film: number) => (film > 12 ? "Freshly inked" : film > 8 ? "Good colour" : film > 4 ? "Running thin" : "Nearly dry");

export interface Print {
  forme: Forme;
  pull: Pull;
}

const VERSION = 1;
/** Longest possible code, so oversized input can be refused before any work is done. */
export const MAX_CODE = Math.ceil(((32 + MAX_RUNS * 10 + MAX_PIECES * 27 + 7) / 8) * (4 / 3)) + 4;

class BitWriter {
  private bits: number[] = [];
  write(value: number, size: number) {
    for (let i = size - 1; i >= 0; i--) this.bits.push((value >> i) & 1);
  }
  bytes(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | (this.bits[i + j] ?? 0);
      out.push(byte);
    }
    return out;
  }
}
class BitReader {
  private at = 0;
  constructor(private data: number[]) {}
  read(size: number): number {
    let value = 0;
    for (let i = 0; i < size; i++, this.at++) {
      const byte = this.data[this.at >> 3];
      if (byte === undefined) throw new RangeError("Code ends early");
      value = (value << 1) | ((byte >> (7 - (this.at & 7))) & 1);
    }
    return value;
  }
  get bytesRead() {
    return Math.ceil(this.at / 8);
  }
}

const checksum = (bytes: readonly number[]) => bytes.reduce((sum, b) => (sum * 31 + b + 7) & 0xff, 17);
const toBase64Url = (bytes: number[]) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (code: string) => Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Packs a whole print into a short string that is safe in a link. */
export function encodePrint({ forme, pull }: Print): string {
  const w = new BitWriter();
  w.write(VERSION, 3);
  w.write(PAPERS.findIndex((p) => p.id === forme.paper), 3);
  w.write(pull.film, 4);
  w.write(pull.bite, 3);
  w.write(pull.number, 8);
  w.write(forme.runs.length, 2);
  for (const run of forme.runs) {
    w.write(INKS.findIndex((ink) => ink.id === run.ink), 3);
    w.write(run.pieces.length, 7);
    for (const p of run.pieces) {
      w.write(FACES.findIndex((f) => f.id === p.face), 2);
      w.write(SIZES.indexOf(p.size), 3);
      w.write(charsOf(p.face).indexOf(p.char), 6);
      w.write(p.x, 8);
      w.write(p.y, 8);
    }
  }
  const bytes = w.bytes();
  return toBase64Url([...bytes, checksum(bytes)]);
}

/** Unpacks a code and checks it against every rule of the bench. Returns null for anything that could not have been printed here. */
export function decodePrint(code: string): Print | null {
  if (code.length < 6 || code.length > MAX_CODE || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const all = fromBase64Url(code);
    const bytes = all.slice(0, -1);
    if (checksum(bytes) !== all.at(-1)) return null;
    const r = new BitReader(bytes);
    if (r.read(3) !== VERSION) return null;
    const paper = PAPERS[r.read(3)]?.id;
    const pull = { film: r.read(4), bite: r.read(3), number: r.read(8) };
    if (!paper || pull.film < 1 || pull.number < 1) return null;
    const runCount = r.read(2);
    const runs: Forme["runs"] = [];
    let id = 1;
    for (let i = 0; i < runCount; i++) {
      const ink = INKS[r.read(3)]?.id;
      const count = r.read(7);
      if (!ink || count > MAX_PIECES) return null;
      const pieces: Piece[] = [];
      for (let n = 0; n < count; n++) {
        const face = FACES[r.read(2)].id;
        const size = SIZES[r.read(3)];
        const char = charsOf(face)[r.read(6)];
        if (!size || !char) return null;
        pieces.push({ id: id++, face, size, char, x: r.read(8), y: r.read(8) });
      }
      runs.push({ ink, pieces });
    }
    const forme: Forme = { paper, runs };
    // One spelling per print keeps the image cache honest.
    if (r.bytesRead !== bytes.length || countPieces(forme) > MAX_PIECES || inspect(forme).length) return null;
    const print = { forme, pull };
    return encodePrint(print) === code ? print : null;
  } catch {
    return null;
  }
}

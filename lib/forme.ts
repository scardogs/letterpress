import type { InkId, PaperId } from "./inks";
import { countOf, FACES, type FaceId, glyphOf, nameOf, ORNAMENT_NAMES, Q, SHEET, type Size, SIZES, widthOf } from "./type";

/** One sort on the bed. x and y are its top left corner on the finished sheet, in quarter-picas. */
export interface Piece {
  id: number;
  face: FaceId;
  size: Size;
  char: string;
  x: number;
  y: number;
}
/** One trip through the press: one ink and the type locked up for it. */
export interface Run {
  ink: InkId;
  pieces: Piece[];
}
export interface Forme {
  paper: PaperId;
  runs: Run[];
}

export const MAX_RUNS = 3;
export const MAX_PIECES = 90;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export function boxOf(piece: Omit<Piece, "id">): Box {
  return { x: piece.x, y: piece.y, w: widthOf(piece.face, piece.char, piece.size), h: piece.size * Q };
}
export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const onSheet = (b: Box) => b.x >= 0 && b.y >= 0 && b.x + b.w <= SHEET.w && b.y + b.h <= SHEET.h;
const shift = (b: Box, dx: number, dy: number): Box => ({ ...b, x: b.x + dx, y: b.y + dy });

export function countPieces(forme: Forme): number {
  return forme.runs.reduce((sum, run) => sum + run.pieces.length, 0);
}

/** Sorts of one kind still in the case. Each run is printed and put away before the next, so counts are per run. */
export function leftInCase(pieces: readonly Piece[], face: FaceId, size: Size, char: string): number {
  const used = pieces.filter((p) => p.face === face && p.size === size && p.char === char).length;
  return countOf(face, char) - used;
}

/**
 * Finds where a group of sorts comes to rest near where it was dropped.
 * It lines up with close neighbours, and slides to the nearest gap if it lands on other type.
 * Returns the extra movement needed, or null when there is no gap nearby.
 */
export function settle(group: readonly Box[], others: readonly Box[], magnet = 5): { dx: number; dy: number } | null {
  if (group.length === 0) return null;
  const left = Math.min(...group.map((b) => b.x));
  const top = Math.min(...group.map((b) => b.y));
  const right = Math.max(...group.map((b) => b.x + b.w));
  const bottom = Math.max(...group.map((b) => b.y + b.h));
  if (right - left > SHEET.w || bottom - top > SHEET.h) return null;

  const clampX = (dx: number) => Math.min(Math.max(dx, -left), SHEET.w - right);
  const clampY = (dy: number) => Math.min(Math.max(dy, -top), SHEET.h - bottom);
  const fits = (dx: number, dy: number) => group.every((b) => others.every((o) => !overlaps(shift(b, dx, dy), o)));

  // Without a neighbour to line up with, sit on the half-pica grid.
  let dx = Math.round(left / 2) * 2 - left;
  let dy = Math.round(top / 2) * 2 - top;
  let bestY = magnet + 1;
  let bestX = magnet + 1;
  for (const o of others) {
    const apart = Math.max(o.x - right, left - (o.x + o.w));
    if (apart > 12 * Q) continue;
    for (const d of [o.y - top, o.y + o.h - bottom, o.y + o.h - top, o.y - bottom]) {
      if (Math.abs(d) < bestY) [bestY, dy] = [Math.abs(d), d];
    }
  }
  for (const o of others) {
    if (top + dy >= o.y + o.h || o.y >= bottom + dy) continue;
    for (const d of [o.x + o.w - left, o.x - right]) {
      if (Math.abs(d) < bestX) [bestX, dx] = [Math.abs(d), d];
    }
  }
  dx = clampX(dx);
  dy = clampY(dy);
  if (fits(dx, dy)) return { dx, dy };

  // Look outward for the closest gap.
  let best: { dx: number; dy: number } | null = null;
  let bestDistance = Infinity;
  const reach = 16 * Q;
  for (let sy = -reach; sy <= reach; sy += 2) {
    for (let sx = -reach; sx <= reach; sx++) {
      const distance = sx * sx + sy * sy;
      if (distance >= bestDistance) continue;
      const tx = clampX(dx + sx);
      const ty = clampY(dy + sy);
      if (fits(tx, ty)) {
        bestDistance = distance;
        best = { dx: tx, dy: ty };
      }
    }
  }
  return best;
}

/** The sorts standing in the same line as this one, touching or nearly so. */
export function lineOf(pieces: readonly Piece[], id: number): number[] {
  const start = pieces.find((p) => p.id === id);
  if (!start) return [];
  const row = pieces.filter((p) => p.y === start.y && p.size === start.size).sort((a, b) => a.x - b.x);
  const gap = start.size * Q * 0.6;
  let from = row.indexOf(start);
  let to = from;
  while (from > 0 && row[from].x - (boxOf(row[from - 1]).x + boxOf(row[from - 1]).w) <= gap) from--;
  while (to < row.length - 1 && row[to + 1].x - (boxOf(row[to]).x + boxOf(row[to]).w) <= gap) to++;
  return row.slice(from, to + 1).map((p) => p.id);
}

export type LineResult = { ok: true; pieces: Omit<Piece, "id">[] } | { ok: false; reason: string };

const spaceOf = (size: Size) => Math.round((size * Q) / 3);
const measure = (text: string, face: FaceId, size: Size) =>
  [...text].reduce((sum, c) => sum + (c === " " ? spaceOf(size) : widthOf(face, c, size)), 0);

/** Sets a line of text, centred, in the first clear space at or below `from`. */
export function setLine(raw: string, face: FaceId, size: Size, standing: readonly Piece[], from = 0): LineResult {
  const text = raw.toUpperCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014]/g, "-").replace(/\s+/g, " ").trim();
  if (face === "ornament") return { ok: false, reason: "Ornaments are placed one at a time. Pick a letter face to set a line." };
  if (!text) return { ok: false, reason: "Type a word or two first." };

  const missing = [...new Set(text)].filter((c) => c !== " " && !glyphOf(face, c));
  if (missing.length) return { ok: false, reason: `The case has no ${missing.join(" or ")}. It holds capitals, figures and & ! ? . , ' - $` };

  const need = new Map<string, number>();
  for (const c of text) if (c !== " ") need.set(c, (need.get(c) ?? 0) + 1);
  for (const [c, n] of need) {
    const left = leftInCase(standing, face, size, c);
    if (n > left) {
      return { ok: false, reason: `Out of sorts: that line needs ${n} × ${c} and the ${size}-line case has ${left === 0 ? "none" : `only ${left}`} left. Try another size or face.` };
    }
  }

  const width = measure(text, face, size);
  if (width > SHEET.w) {
    const smaller = [...SIZES].reverse().find((s) => s < size && measure(text, face, s) <= SHEET.w);
    const advice = smaller ? `${smaller}-line would fit.` : "Break it into two lines.";
    return { ok: false, reason: `Too wide: that line is ${Math.ceil(width / Q)} picas and the bed is ${SHEET.w / Q}. ${advice}` };
  }

  const pieces: Omit<Piece, "id">[] = [];
  let x = Math.floor((SHEET.w - width) / 2);
  for (const char of text) {
    if (char !== " ") pieces.push({ face, size, char, x, y: 0 });
    x += char === " " ? spaceOf(size) : widthOf(face, char, size);
  }
  const boxes = pieces.map(boxOf);
  const taken = standing.map(boxOf);
  const last = SHEET.h - size * Q;
  const clear = (y: number) => boxes.every((b) => taken.every((o) => !overlaps(shift(b, 0, y), o)));
  const start = Math.min(Math.max(0, from), last);
  for (let step = 0; step <= last; step++) {
    const y = (start + step) % (last + 1);
    if (clear(y)) return { ok: true, pieces: pieces.map((p) => ({ ...p, y })) };
  }
  return { ok: false, reason: "No clear line that deep is left on the bed. Move something, or start a new colour." };
}

/** Everything that would stop a forme going to press. The server runs this on every link it is given. */
export function inspect(forme: Forme): string[] {
  const faults: string[] = [];
  if (forme.runs.length < 1 || forme.runs.length > MAX_RUNS) faults.push(`A print has one to ${MAX_RUNS} colours.`);
  const total = countPieces(forme);
  if (total === 0) faults.push("There is no type on the bed.");
  if (total > MAX_PIECES) faults.push(`The bed holds ${MAX_PIECES} sorts at most.`);
  forme.runs.forEach((run, i) => {
    const label = `Colour ${i + 1}`;
    const boxes = run.pieces.map(boxOf);
    if (run.pieces.some((p) => !glyphOf(p.face, p.char) || !SIZES.includes(p.size))) faults.push(`${label} uses a sort that is not in the case.`);
    if (!boxes.every(onSheet)) faults.push(`${label} has type hanging off the sheet.`);
    if (boxes.some((a, m) => boxes.some((b, n) => n > m && overlaps(a, b)))) faults.push(`${label} has two sorts in the same place.`);
    if (run.pieces.some((p) => leftInCase(run.pieces, p.face, p.size, p.char) < 0)) faults.push(`${label} uses more of a letter than the case holds.`);
  });
  return faults;
}

function rowsOf(pieces: readonly Piece[]): string[] {
  const rows: Piece[][] = [];
  for (const piece of [...pieces].sort((a, b) => a.y + a.size * 2 - (b.y + b.size * 2) || a.x - b.x)) {
    const row = rows.find(([first]) => {
      const shared = Math.min(first.y + first.size * Q, piece.y + piece.size * Q) - Math.max(first.y, piece.y);
      return shared > Math.min(first.size, piece.size) * Q * 0.5;
    });
    if (row) row.push(piece);
    else rows.push([piece]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    return row.reduce((text, piece, i) => {
      if (i === 0) return piece.char;
      const previous = boxOf(row[i - 1]);
      const gap = piece.x - (previous.x + previous.w);
      return text + (gap > piece.size * Q * 0.2 ? " " : "") + piece.char;
    }, "");
  });
}

/** What the print says, line by line, for titles and screen readers. */
export function readForme(forme: Forme): string {
  const lines = forme.runs.flatMap((run) => rowsOf(run.pieces.filter((p) => p.face !== "ornament")));
  if (lines.length) return lines.join(" / ");
  const names = new Set(forme.runs.flatMap((run) => run.pieces.map((p) => ORNAMENT_NAMES[p.char])));
  return [...names].join(", ") || "Blank sheet";
}

export function describePiece(piece: Piece): string {
  const face = FACES.find((f) => f.id === piece.face)!;
  const what = piece.face === "ornament" ? nameOf(piece.face, piece.char) : `${nameOf(piece.face, piece.char)}, ${face.name}`;
  return `${what}, ${piece.size}-line, ${piece.x / Q} picas from the left, ${piece.y / Q} from the top`;
}


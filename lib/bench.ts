import type { Pull } from "./code";
import { boxOf, countPieces, type Forme, leftInCase, MAX_PIECES, MAX_RUNS, type Piece, setLine, settle } from "./forme";
import { type InkId, INKS, type PaperId } from "./inks";
import { type FaceId, nameOf, Q, SHEET, type Size, widthOf } from "./type";

/** The state of the bench. Kept out of React so every rule can be tested on its own. */
export interface Bench {
  forme: Forme;
  /** The colour being set. */
  run: number;
  selected: number[];
  past: Forme[];
  future: Forme[];
  nextId: number;
  /** Said aloud to screen readers and shown under the bed. `at` makes repeats count as new. */
  note: { text: string; bad: boolean; at: number };
}

export type BenchAction =
  | { type: "place"; face: FaceId; size: Size; char: string; at?: { x: number; y: number } }
  | { type: "line"; text: string; face: FaceId; size: Size }
  | { type: "move"; ids: number[]; dx: number; dy: number }
  | { type: "nudge"; dx: number; dy: number }
  | { type: "remove"; ids: number[] }
  | { type: "select"; ids: number[] }
  | { type: "ink"; ink: InkId }
  | { type: "paper"; paper: PaperId }
  | { type: "run"; run: number }
  | { type: "add-run" }
  | { type: "drop-run" }
  | { type: "clear" }
  | { type: "load"; forme: Forme; text: string }
  | { type: "say"; text: string }
  | { type: "undo" }
  | { type: "redo" };

const HISTORY = 60;

export function openBench(forme: Forme): Bench {
  const ids = forme.runs.flatMap((run) => run.pieces.map((p) => p.id));
  return {
    forme,
    run: forme.runs.length - 1,
    selected: [],
    past: [],
    future: [],
    nextId: Math.max(0, ...ids) + 1,
    note: { text: "", bad: false, at: 0 },
  };
}

export const piecesOf = (bench: Bench) => bench.forme.runs[bench.run].pieces;

/** Where the next sort goes when it is tapped rather than dragged: after the selected one, else after the last one set. */
function nextSpot(bench: Bench, face: FaceId, char: string, size: Size): { x: number; y: number } {
  const pieces = piecesOf(bench);
  const after = pieces.find((p) => p.id === bench.selected.at(-1)) ?? pieces.at(-1);
  const w = widthOf(face, char, size);
  const h = size * Q;
  if (!after) return { x: 4 * Q, y: 4 * Q };
  const box = boxOf(after);
  const x = box.x + box.w;
  if (x + w <= SHEET.w) return { x, y: box.y + box.h - h };
  return { x: 4 * Q, y: box.y + box.h };
}

export function benchReducer(bench: Bench, action: BenchAction): Bench {
  const say = (text: string, bad = false) => ({ text, bad, at: bench.note.at + 1 });
  const refuse = (text: string): Bench => ({ ...bench, note: say(text, true) });
  const change = (forme: Forme, rest: Partial<Bench>): Bench => ({
    ...bench,
    past: [...bench.past.slice(-HISTORY + 1), bench.forme],
    future: [],
    ...rest,
    forme,
  });
  const withPieces = (pieces: Piece[]): Forme => ({
    ...bench.forme,
    runs: bench.forme.runs.map((run, i) => (i === bench.run ? { ...run, pieces } : run)),
  });
  const pieces = piecesOf(bench);

  switch (action.type) {
    case "place": {
      const { face, size, char } = action;
      const name = nameOf(face, char);
      if (leftInCase(pieces, face, size, char) <= 0) return refuse(`Out of sorts: every ${size}-line ${name} is already on the bed.`);
      if (countPieces(bench.forme) >= MAX_PIECES) return refuse(`The bed is full at ${MAX_PIECES} sorts.`);
      const piece: Piece = { id: bench.nextId, face, size, char, ...(action.at ?? nextSpot(bench, face, char, size)) };
      const rest = settle([boxOf(piece)], pieces.map(boxOf));
      if (!rest) return refuse(`No room there for a ${size}-line ${name}.`);
      piece.x += rest.dx;
      piece.y += rest.dy;
      return change(withPieces([...pieces, piece]), { nextId: bench.nextId + 1, selected: [piece.id], note: say(`${name} placed.`) });
    }
    case "line": {
      const lowest = Math.max(0, ...pieces.map((p) => p.y + p.size * Q + Q));
      const result = setLine(action.text, action.face, action.size, pieces, pieces.length ? lowest : 5 * Q);
      if (!result.ok) return refuse(result.reason);
      if (countPieces(bench.forme) + result.pieces.length > MAX_PIECES) return refuse(`That would put more than ${MAX_PIECES} sorts on the bed.`);
      const set = result.pieces.map((p, i) => ({ ...p, id: bench.nextId + i }));
      return change(withPieces([...pieces, ...set]), {
        nextId: bench.nextId + set.length,
        selected: set.map((p) => p.id),
        note: say("Line set. Drag it where you want it."),
      });
    }
    case "move": {
      const moving = pieces.filter((p) => action.ids.includes(p.id));
      if (!moving.length) return bench;
      const others = pieces.filter((p) => !action.ids.includes(p.id)).map(boxOf);
      const target = moving.map((p) => boxOf({ ...p, x: p.x + action.dx, y: p.y + action.dy }));
      const rest = settle(target, others);
      if (!rest) return refuse("No room there. It went back where it was.");
      const dx = action.dx + rest.dx;
      const dy = action.dy + rest.dy;
      if (!dx && !dy) return { ...bench, selected: action.ids };
      const moved = pieces.map((p) => (action.ids.includes(p.id) ? { ...p, x: p.x + dx, y: p.y + dy } : p));
      return change(withPieces(moved), { selected: action.ids, note: say("Moved.") });
    }
    case "nudge": {
      // Arrow keys move by exact steps, so they stop at neighbours instead of jumping over them.
      const moving = pieces.filter((p) => bench.selected.includes(p.id));
      if (!moving.length) return bench;
      const moved = moving.map((p) => ({ ...p, x: p.x + action.dx, y: p.y + action.dy }));
      const forme = withPieces(pieces.map((p) => moved.find((m) => m.id === p.id) ?? p));
      const others = pieces.filter((p) => !bench.selected.includes(p.id)).map(boxOf);
      const blocked = moved.map(boxOf).some(
        (b) =>
          b.x < 0 || b.y < 0 || b.x + b.w > SHEET.w || b.y + b.h > SHEET.h ||
          others.some((o) => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h),
      );
      if (blocked) return refuse("Blocked: that is as far as it goes.");
      const first = moved[0];
      return change(forme, { note: say(`${first.x / Q} picas from the left, ${first.y / Q} from the top.`) });
    }
    case "remove": {
      const kept = pieces.filter((p) => !action.ids.includes(p.id));
      const gone = pieces.length - kept.length;
      if (!gone) return bench;
      return change(withPieces(kept), { selected: [], note: say(gone === 1 ? "Back in the case." : `${gone} sorts back in the case.`) });
    }
    case "select":
      return { ...bench, selected: action.ids };
    case "ink":
      return change(
        { ...bench.forme, runs: bench.forme.runs.map((run, i) => (i === bench.run ? { ...run, ink: action.ink } : run)) },
        {},
      );
    case "paper":
      return change({ ...bench.forme, paper: action.paper }, {});
    case "run":
      return bench.forme.runs[action.run] ? { ...bench, run: action.run, selected: [] } : bench;
    case "add-run": {
      if (bench.forme.runs.length >= MAX_RUNS) return refuse(`${MAX_RUNS} colours is the most this press will register.`);
      const used = bench.forme.runs.map((run) => run.ink);
      const ink = INKS.find((i) => !used.includes(i.id))!.id;
      return change(
        { ...bench.forme, runs: [...bench.forme.runs, { ink, pieces: [] }] },
        { run: bench.forme.runs.length, selected: [], note: say("New colour. It prints over the others, and the case is full again.") },
      );
    }
    case "drop-run": {
      if (bench.forme.runs.length === 1) return bench;
      const runs = bench.forme.runs.filter((_, i) => i !== bench.run);
      return change({ ...bench.forme, runs }, { run: Math.max(0, bench.run - 1), selected: [], note: say("Colour removed.") });
    }
    case "clear":
      return change({ ...bench.forme, runs: [{ ink: bench.forme.runs[0].ink, pieces: [] }] }, { run: 0, selected: [], note: say("Bed cleared. Undo brings it back.") });
    case "load": {
      const fresh = openBench(action.forme);
      return change(action.forme, { run: fresh.run, nextId: Math.max(bench.nextId, fresh.nextId), selected: [], note: say(action.text) });
    }
    case "say":
      return refuse(action.text);
    case "undo":
    case "redo": {
      const from = action.type === "undo" ? bench.past : bench.future;
      const forme = from.at(-1);
      if (!forme) return bench;
      const rest = from.slice(0, -1);
      return {
        ...bench,
        forme,
        past: action.type === "undo" ? rest : [...bench.past, bench.forme],
        future: action.type === "undo" ? [...bench.future, bench.forme] : rest,
        run: Math.min(bench.run, forme.runs.length - 1),
        selected: [],
        note: say(action.type === "undo" ? "Undone." : "Redone."),
      };
    }
  }
}

/** Each sheet takes ink off the rollers. */
export function nextPull(pull: Pull): Pull {
  return { ...pull, film: Math.max(1, pull.film - 2), number: Math.min(255, pull.number + 1) };
}

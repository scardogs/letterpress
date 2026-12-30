import { describe, expect, it } from "vitest";
import { benchReducer, nextPull, openBench, piecesOf } from "@/lib/bench";
import { boxOf, type Forme, inspect, lineOf, overlaps, readForme, setLine, settle } from "@/lib/forme";
import { Q, SHEET } from "@/lib/type";

const empty = (): Forme => ({ paper: "white", runs: [{ ink: "black", pieces: [] }] });
const bench = () => openBench(empty());

describe("setting a line", () => {
  it("centres the line and keeps every sort on the sheet", () => {
    const result = setLine("good news", "gothic", 6, []);
    if (!result.ok) throw new Error(result.reason);
    const boxes = result.pieces.map(boxOf);
    const left = boxes[0].x;
    const right = SHEET.w - (boxes.at(-1)!.x + boxes.at(-1)!.w);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
    expect(boxes.every((a, i) => boxes.every((b, j) => i === j || !overlaps(a, b)))).toBe(true);
  });
  it("runs out of sorts", () => {
    const result = setLine("ZZ", "gothic", 6, []);
    expect(result).toMatchObject({ ok: false, reason: expect.stringContaining("Out of sorts") });
  });
  it("suggests a size that fits when the line is too wide", () => {
    const result = setLine("PRINTS", "fat", 24, []);
    expect(result).toMatchObject({ ok: false, reason: expect.stringMatching(/Too wide.*6-line would fit/) });
  });
  it("names characters the case does not hold", () => {
    expect(setLine("A%", "gothic", 6, [])).toMatchObject({ ok: false, reason: expect.stringContaining("no %") });
  });
  it("moves down to clear space", () => {
    let b = benchReducer(bench(), { type: "line", text: "ONE", face: "gothic", size: 10 });
    b = benchReducer(b, { type: "line", text: "TWO", face: "gothic", size: 10 });
    expect(piecesOf(b)).toHaveLength(6);
    expect(inspect(b.forme)).toEqual([]);
  });
});

describe("settling", () => {
  const block = { x: 40, y: 40, w: 24, h: 40 };
  it("snaps against a close neighbour", () => {
    expect(settle([{ x: 67, y: 42, w: 20, h: 40 }], [block])).toEqual({ dx: -3, dy: -2 });
  });
  it("slides off type it was dropped on", () => {
    const box = { x: 44, y: 44, w: 20, h: 40 };
    const rest = settle([box], [block])!;
    expect(overlaps({ ...box, x: box.x + rest.dx, y: box.y + rest.dy }, block)).toBe(false);
  });
  it("brings type back onto the sheet", () => {
    expect(settle([{ x: -30, y: 300, w: 20, h: 40 }], [])).toEqual({ dx: 30, dy: -100 });
  });
  it("gives up when there is no gap", () => {
    expect(settle([block], [{ x: 0, y: 0, w: SHEET.w, h: SHEET.h }])).toBeNull();
  });
});

describe("the bench", () => {
  it("refuses a sort that is used up, then hands it back on removal", () => {
    let b = benchReducer(bench(), { type: "place", face: "fat", size: 6, char: "Q" });
    const [q] = piecesOf(b);
    b = benchReducer(b, { type: "place", face: "fat", size: 6, char: "Q" });
    expect(piecesOf(b)).toHaveLength(1);
    expect(b.note).toMatchObject({ bad: true, text: expect.stringContaining("Out of sorts") });
    b = benchReducer(b, { type: "remove", ids: [q.id] });
    b = benchReducer(b, { type: "place", face: "fat", size: 6, char: "Q" });
    expect(piecesOf(b)).toHaveLength(1);
  });
  it("taps letters into a word, left to right", () => {
    let b = bench();
    for (const char of "PRESS") b = benchReducer(b, { type: "place", face: "gothic", size: 10, char });
    expect(readForme(b.forme)).toBe("PRESS");
  });
  it("blocks a nudge into other type", () => {
    let b = benchReducer(bench(), { type: "line", text: "HI", face: "gothic", size: 10 });
    b = benchReducer(b, { type: "select", ids: [piecesOf(b)[0].id] });
    const before = b.forme;
    b = benchReducer(b, { type: "nudge", dx: Q, dy: 0 });
    expect(b.forme).toBe(before);
    expect(b.note.bad).toBe(true);
  });
  it("lets a second colour sit on top of the first", () => {
    let b = benchReducer(bench(), { type: "place", face: "ornament", size: 24, char: "a", at: { x: 40, y: 40 } });
    b = benchReducer(b, { type: "add-run" });
    b = benchReducer(b, { type: "place", face: "ornament", size: 24, char: "a", at: { x: 40, y: 40 } });
    expect(b.forme.runs[1].pieces[0]).toMatchObject({ x: 40, y: 40 });
    expect(inspect(b.forme)).toEqual([]);
  });
  it("undoes and redoes", () => {
    const set = benchReducer(bench(), { type: "line", text: "HI", face: "gothic", size: 10 });
    const undone = benchReducer(set, { type: "undo" });
    expect(piecesOf(undone)).toHaveLength(0);
    expect(benchReducer(undone, { type: "redo" }).forme).toEqual(set.forme);
  });
  it("picks out one line at a time", () => {
    let b = benchReducer(bench(), { type: "line", text: "TOP LINE", face: "gothic", size: 6 });
    b = benchReducer(b, { type: "line", text: "NEXT", face: "gothic", size: 6 });
    expect(lineOf(piecesOf(b), piecesOf(b)[0].id)).toHaveLength(7);
  });
  it("uses up ink with each pull", () => {
    expect(nextPull({ film: 15, bite: 4, number: 1 })).toEqual({ film: 13, bite: 4, number: 2 });
    expect(nextPull({ film: 1, bite: 4, number: 255 })).toEqual({ film: 1, bite: 4, number: 255 });
  });
});

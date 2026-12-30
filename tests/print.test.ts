import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { decodePrint, encodePrint, MAX_CODE, type Print } from "@/lib/code";
import { inspect, type Piece, readForme } from "@/lib/forme";
import { HOUSE } from "@/lib/house";
import { pressSheet } from "@/lib/impression";
import { pathToPdf, platesPdf } from "@/lib/plates";

const piece = (over: Partial<Piece> = {}): Piece => ({ id: 1, face: "gothic", size: 10, char: "A", x: 10, y: 10, ...over });
const print = (pieces: Piece[]): Print => ({ forme: { paper: "white", runs: [{ ink: "red", pieces }] }, pull: { film: 12, bite: 4, number: 1 } });

describe("print codes", () => {
  it.each(HOUSE.map((h) => [h.slug, h] as const))("round trips %s", (_, { print: original, code }) => {
    expect(inspect(original.forme)).toEqual([]);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code.length).toBeLessThanOrEqual(MAX_CODE);
    expect(decodePrint(code)).toEqual(original);
  });
  it("rejects a mistyped code", () => {
    const { code } = HOUSE[0];
    const wrong = code.slice(0, 8) + (code[8] === "A" ? "B" : "A") + code.slice(9);
    expect(decodePrint(wrong)).toBeNull();
  });
  it.each([
    ["overlapping type", [piece(), piece({ id: 2, x: 12 })]],
    ["type off the sheet", [piece({ x: 190 })]],
    ["more letters than the case holds", [piece({ char: "Q" }), piece({ id: 2, char: "Q", x: 100 })]],
    ["an empty bed", []],
  ])("rejects a well-formed code with %s", (_, pieces) => {
    expect(decodePrint(encodePrint(print(pieces)))).toBeNull();
  });
  it.each(["", "x", "../../etc/passwd", "A".repeat(5000), "%00%00%00", "AAAAAAAAAA"])("rejects junk %#", (junk) => {
    expect(decodePrint(junk)).toBeNull();
  });
  it("reads a print back as words", () => {
    expect(HOUSE.map((h) => readForme(h.print.forme))).toContain("GOOD / NEWS / TRAVELS SLOWLY");
  });
});

describe("the ink model", () => {
  const w = 96;
  const h = 120;
  const mask = new Uint8Array(w * h);
  for (let y = 30; y < 90; y++) mask.fill(255, y * w + 20, y * w + 76);
  const press = (film: number, number = 1, plates = [{ mask, ink: [232, 52, 36] as const }]) => pressSheet(plates, [247, 247, 244], { film, bite: 4, number }, w, h);
  const greenAt = (px: Uint8ClampedArray) => {
    let sum = 0;
    for (let y = 40; y < 80; y++) for (let x = 30; x < 66; x++) sum += px[(y * w + x) * 4 + 1];
    return sum / (40 * 36);
  };

  it("is the same every time for the same pull, and different for the next one", () => {
    expect(press(10)).toEqual(press(10));
    expect(press(10)).not.toEqual(press(10, 2));
  });
  it("prints paler as the ink runs down", () => {
    expect(greenAt(press(15))).toBeLessThan(greenAt(press(7)));
    expect(greenAt(press(7))).toBeLessThan(greenAt(press(2)));
  });
  it("mixes a darker colour where two inks overlap", () => {
    const both = press(15, 1, [{ mask, ink: [232, 52, 36] as const }, { mask, ink: [22, 112, 196] as unknown as readonly [232, 52, 36] }]);
    expect(greenAt(both)).toBeLessThan(greenAt(press(15)));
  });
  it("leaves bare paper alone", () => {
    const px = press(15);
    expect(px[0]).toBeGreaterThan(238);
    expect(px[3]).toBe(255);
  });
});

describe("plates", () => {
  it("raises quadratic curves to cubics", () => {
    expect(pathToPdf("M0 0Q30 0 30 30Z")).toBe("0 0 m\n20 0 30 10 30 30 c\nh");
  });
  it("writes a composite and one page per ink, with a correct cross-reference table", () => {
    const pdf = platesPdf(HOUSE[2].print.forme);
    const raw = pdf.toString("latin1");
    expect(raw).toContain("/Count 4");
    expect(raw).toContain("/Tram#20blue");
    const start = Number(raw.match(/startxref\n(\d+)/)![1]);
    const table = raw.slice(start);
    expect(table.startsWith("xref")).toBe(true);
    [...table.matchAll(/^(\d{10}) 00000 n/gm)].forEach(([, offset], i) => {
      expect(raw.slice(Number(offset)).startsWith(`${i + 1} 0 obj`)).toBe(true);
    });
    const first = pdf.indexOf("stream\n") + 7;
    expect(inflateSync(pdf.subarray(first, pdf.indexOf("\nendstream"))).toString("latin1")).toContain("/Over gs");
  });
});

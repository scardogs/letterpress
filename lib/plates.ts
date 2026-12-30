import { deflateSync } from "node:zlib";
import { type Forme, readForme } from "./forme";
import { inkOf } from "./inks";
import { placeGlyph } from "./svg";
import { Q, SHEET } from "./type";

const PT = 12 / Q; // points per quarter-pica
const MARGIN = 36;
const PAGE = { w: SHEET.w * PT + MARGIN * 2, h: SHEET.h * PT + MARGIN * 2 };
const n = (v: number) => String(+v.toFixed(3));

/** Turns SVG path data into PDF drawing operators. PDF has no quadratic curves, so those are raised to cubics. */
export function pathToPdf(d: string): string {
  const out: string[] = [];
  let at = [0, 0];
  for (const [, op, args] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const v = args.trim() ? args.trim().split(/\s+/).map(Number) : [];
    if (op === "Z") {
      out.push("h");
      continue;
    }
    if (op === "M" || op === "L") out.push(`${v[0]} ${v[1]} ${op === "M" ? "m" : "l"}`);
    else if (op === "C") out.push(`${v.join(" ")} c`);
    else {
      const [cx, cy, x, y] = v;
      const c1 = [at[0] + ((cx - at[0]) * 2) / 3, at[1] + ((cy - at[1]) * 2) / 3];
      const c2 = [x + ((cx - x) * 2) / 3, y + ((cy - y) * 2) / 3];
      out.push(`${[...c1, ...c2, x, y].map(n).join(" ")} c`);
    }
    at = v.slice(-2);
  }
  return out.join("\n");
}

function runOperators(run: Forme["runs"][number], space: string): string {
  const body = run.pieces.map((piece) => {
    const { d, x, y, scale } = placeGlyph(piece);
    const s = scale * PT;
    // PDF measures up from the bottom left; type data measures down from the top left.
    return `q ${n(s)} 0 0 ${n(-s)} ${n(MARGIN + x * PT)} ${n(PAGE.h - MARGIN - y * PT)} cm\n${pathToPdf(d)}\nf Q`;
  });
  return `/${space} cs 1 scn\n${body.join("\n")}`;
}

function marks(): string {
  const [l, r, b, t] = [MARGIN, PAGE.w - MARGIN, MARGIN, PAGE.h - MARGIN];
  const lines = [l, r].flatMap((x) => [[x, 6, x, b - 6], [x, t + 6, x, PAGE.h - 6]]).concat([b, t].flatMap((y) => [[6, y, l - 6, y], [r + 6, y, PAGE.w - 6, y]]));
  return `/All CS 1 SCN 0.4 w\n${lines.map(([x1, y1, x2, y2]) => `${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`).join("\n")}`;
}

const text = (value: string) => value.replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7e]/g, "");

/**
 * Writes a print as a vector PDF: a composite, then one page per ink with crop marks.
 * Inks are real spot colours, so a print shop's software sees named plates.
 */
export function platesPdf(forme: Forme): Buffer {
  const runs = forme.runs.filter((run) => run.pieces.length);
  const objects: (string | Buffer)[] = [];
  const add = (body: string | Buffer) => objects.push(body);
  const stream = (content: string) => {
    const packed = deflateSync(Buffer.from(content, "latin1"));
    return add(Buffer.concat([Buffer.from(`<< /Length ${packed.length} /Filter /FlateDecode >>\nstream\n`), packed, Buffer.from("\nendstream")]));
  };
  const separation = (name: string, cmyk: readonly number[]) =>
    `[/Separation /${name.replace(/ /g, "#20")} /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [${cmyk.join(" ")}] /N 1 >>]`;

  const catalog = add("");
  const tree = add("");
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const spaces = runs.map((run, i) => `/Ink${i} ${separation(inkOf(run.ink).name, inkOf(run.ink).cmyk)}`).join(" ");
  const resources = add(
    `<< /Font << /F ${font} 0 R >> /ColorSpace << ${spaces} /All ${separation("All", [1, 1, 1, 1])} >> /ExtGState << /Over << /BM /Multiply /OP true /op true /OPM 1 >> >> >>`,
  );
  const reads = readForme(forme);
  const caption = (value: string) => `BT /All cs 1 scn /F 7 Tf ${MARGIN + 6} 14 Td (${text(value)}) Tj ET`;
  const contents = [
    stream(`/Over gs\n${runs.map((run, i) => runOperators(run, `Ink${i}`)).join("\n")}\n${marks()}\n${caption(`${reads} - composite`)}`),
    ...runs.map((run, i) => stream(`${runOperators(run, `Ink${i}`)}\n${marks()}\n${caption(`${reads} - plate ${i + 1} of ${runs.length}, ${inkOf(run.ink).name}`)}`)),
  ];
  const trim = `[${MARGIN} ${MARGIN} ${PAGE.w - MARGIN} ${PAGE.h - MARGIN}]`;
  const pages = contents.map((content) =>
    add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /TrimBox ${trim} /Resources ${resources} 0 R /Contents ${content} 0 R >>`),
  );
  const info = add(`<< /Title (${text(reads)}) /Creator (Out of Sorts) >>`);
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`;
  objects[tree - 1] = `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((p) => `${p} 0 R`).join(" ")}] >>`;

  const parts: Buffer[] = [Buffer.from("%PDF-1.6\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let length = parts[0].length;
  const offsets = objects.map((body, i) => {
    const start = length;
    const part = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.from(body as string), Buffer.from("\nendobj\n")]);
    parts.push(part);
    length += part.length;
    return start;
  });
  const table = offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  parts.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${length}\n%%EOF\n`));
  return Buffer.concat(parts);
}

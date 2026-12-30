import type { Run } from "./forme";
import { glyphOf, Q, SHEET, widthOf } from "./type";

/** Where a glyph's 1000-unit outline sits on the sheet, in quarter-picas. */
export function placeGlyph(piece: Run["pieces"][number]) {
  const glyph = glyphOf(piece.face, piece.char)!;
  const scale = (piece.size * Q) / 1000;
  // Widths are rounded to whole quarter-picas, so centre the outline on its body.
  const x = piece.x + (widthOf(piece.face, piece.char, piece.size) - glyph.w * scale) / 2;
  return { d: glyph.d, x, y: piece.y, scale };
}

/** One colour as a flat white-on-black mask. */
export function maskSvg(run: Run, width: number, height: number): string {
  const paths = run.pieces.map((piece) => {
    const { d, x, y, scale } = placeGlyph(piece);
    return `<path transform="translate(${x.toFixed(3)} ${y}) scale(${scale})" d="${d}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${SHEET.w} ${SHEET.h}"><rect width="100%" height="100%"/><g fill="#fff">${paths.join("")}</g></svg>`;
}

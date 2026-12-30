import { boxOf, type Piece } from "@/lib/forme";
import { placeGlyph } from "@/lib/svg";

/** One wooden sort, drawn in sheet units. Expects to be inside an SVG that uses them. */
export function SortBlock({ piece, colour }: { piece: Piece; colour: string }) {
  const box = boxOf(piece);
  const { d, x, y, scale } = placeGlyph(piece);
  const edge = Math.min(0.5, box.h / 40);
  return (
    <>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="var(--maple-dark)" />
      <rect x={box.x + edge / 2} y={box.y + edge / 2} width={Math.max(0, box.w - edge)} height={box.h - edge} fill="var(--maple)" />
      <path d={d} transform={`translate(${x} ${y}) scale(${scale})`} fill={colour} />
    </>
  );
}

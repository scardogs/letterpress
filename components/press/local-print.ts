import type { Print } from "@/lib/code";
import { pressSheet } from "@/lib/impression";
import { inkOf, paperOf } from "@/lib/inks";
import { placeGlyph } from "@/lib/svg";
import { SHEET } from "@/lib/type";

export const PREVIEW = { w: 960, h: 1200 };

/** Prints to a canvas, using the browser for the flat type and the shared ink model for everything else. */
export function printToCanvas(canvas: HTMLCanvasElement, { forme, pull }: Print) {
  const { w, h } = PREVIEW;
  const scratch = document.createElement("canvas");
  scratch.width = w;
  scratch.height = h;
  const pen = scratch.getContext("2d", { willReadFrequently: true })!;
  const unit = w / SHEET.w;
  const plates = forme.runs.map((run) => {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, w, h);
    for (const piece of run.pieces) {
      const { d, x, y, scale } = placeGlyph(piece);
      pen.setTransform(scale * unit, 0, 0, scale * unit, x * unit, y * unit);
      pen.fill(new Path2D(d));
    }
    const { data } = pen.getImageData(0, 0, w, h);
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3];
    return { mask, ink: inkOf(run.ink).rgb };
  });
  const pixels = pressSheet(plates, paperOf(forme.paper).rgb, pull, w, h);
  canvas.getContext("2d")!.putImageData(new ImageData(pixels, w, h), 0, 0);
}

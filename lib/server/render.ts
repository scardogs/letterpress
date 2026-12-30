import "server-only";
import sharp from "sharp";
import type { Print } from "@/lib/code";
import { pressSheet } from "@/lib/impression";
import { inkOf, paperOf } from "@/lib/inks";
import { maskSvg } from "@/lib/svg";
import { SHEET } from "@/lib/type";

/** The sizes this server will print. A fixed list, so nobody can ask for a wall. */
export const WIDTHS = [480, 960, 2400] as const;
export type Width = (typeof WIDTHS)[number];

/** Runs a print through the ink model and returns an image pipeline. */
export async function renderPrint({ forme, pull }: Print, width: number) {
  const height = (width * SHEET.h) / SHEET.w;
  const plates = await Promise.all(
    forme.runs
      .filter((run) => run.pieces.length)
      .map(async (run) => ({
        ink: inkOf(run.ink).rgb,
        mask: new Uint8Array(await sharp(Buffer.from(maskSvg(run, width, height))).extractChannel(0).raw().toBuffer()),
      })),
  );
  const pixels = pressSheet(plates, paperOf(forme.paper).rgb, pull, width, height);
  return sharp(Buffer.from(pixels.buffer), { raw: { width, height, channels: 4 } }).removeAlpha();
}

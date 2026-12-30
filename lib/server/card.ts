import "server-only";
import sharp from "sharp";
import type { Print } from "@/lib/code";
import { renderPrint } from "./render";

export const CARD = { width: 1200, height: 630 };

/** A link preview: prints laid out on the enamel of the press. */
export async function previewCard(prints: readonly Print[]): Promise<Response> {
  const width = prints.length === 1 ? 456 : 348;
  const height = (width * 5) / 4;
  const gap = 36;
  const left = Math.round((CARD.width - prints.length * width - (prints.length - 1) * gap) / 2);
  const top = Math.round((CARD.height - height) / 2);
  const sheets = await Promise.all(
    prints.map(async (print, i) => ({ input: await (await renderPrint(print, 480)).resize(width, height).png().toBuffer(), left: left + i * (width + gap), top })),
  );
  const shadow = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}" height="${CARD.height}">${sheets
    .map((s) => `<rect x="${s.left + 8}" y="${s.top + 10}" width="${width}" height="${height}" fill="#7f9486"/>`)
    .join("")}</svg>`;
  const image = await sharp({ create: { ...CARD, channels: 3, background: "#a3b5a8" } })
    .composite([{ input: Buffer.from(shadow) }, ...sheets])
    .png()
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/png" } });
}

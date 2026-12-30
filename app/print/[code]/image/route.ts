import { z } from "zod";
import { decodePrint } from "@/lib/code";
import { renderPrint, WIDTHS } from "@/lib/server/render";

const query = z.object({
  w: z.coerce.number().refine((w): w is (typeof WIDTHS)[number] => (WIDTHS as readonly number[]).includes(w)).default(960),
  download: z.literal("1").optional(),
});

/** Prints a sheet. The largest size is 8 by 10 inches at 300 dpi. */
export async function GET(request: Request, { params }: RouteContext<"/print/[code]/image">) {
  const { code } = await params;
  const print = decodePrint(code);
  if (!print) return Response.json({ error: "That code is not a print." }, { status: 404 });
  const asked = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!asked.success) return Response.json({ error: `w must be one of ${WIDTHS.join(", ")}.` }, { status: 400 });

  const { w, download } = asked.data;
  const sheet = await renderPrint(print, w);
  const full = w === 2400;
  const body = full ? await sheet.withMetadata({ density: 300 }).png({ compressionLevel: 6 }).toBuffer() : await sheet.webp({ quality: 86 }).toBuffer();
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": full ? "image/png" : "image/webp",
      // The code describes the picture completely, so it can never go stale.
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="out-of-sorts-sheet-${print.pull.number}.${full ? "png" : "webp"}"`,
    },
  });
}

import { decodePrint } from "@/lib/code";
import { platesPdf } from "@/lib/plates";

/** The same print as vector artwork: a composite and one page per ink. */
export async function GET(_: Request, { params }: RouteContext<"/print/[code]/plates">) {
  const print = decodePrint((await params).code);
  if (!print) return Response.json({ error: "That code is not a print." }, { status: 404 });
  return new Response(new Uint8Array(platesPdf(print.forme)), {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": 'attachment; filename="out-of-sorts-plates.pdf"',
    },
  });
}

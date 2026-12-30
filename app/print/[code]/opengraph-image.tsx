import { notFound } from "next/navigation";
import { decodePrint } from "@/lib/code";
import { CARD, previewCard } from "@/lib/server/card";

export const alt = "A letterpress print made at Out of Sorts";
export const size = CARD;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const print = decodePrint((await params).code);
  if (!print) notFound();
  return previewCard([print]);
}

import { HOUSE } from "@/lib/house";
import { CARD, previewCard } from "@/lib/server/card";

export const alt = "Three letterpress prints from Out of Sorts";
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  return previewCard(HOUSE.slice(0, 3).map((h) => h.print));
}

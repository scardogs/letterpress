import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { glyphOf } from "@/lib/type";

const SPILL = [["P", -14, 0], ["I", 22, 18], ["E", -4, -8], ["D", 31, 12]] as const;

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 sm:px-8">
      <div aria-hidden="true" className="mb-12 flex gap-3">
        {SPILL.map(([char, turn, drop]) => {
          const glyph = glyphOf("fat", char)!;
          return (
            <svg key={char} viewBox={`0 0 ${glyph.w} 1000`} className="h-16 sm:h-28" style={{ transform: `translateY(${drop}px) rotate(${turn}deg)` }}>
              <rect width={glyph.w} height="1000" fill="var(--maple)" />
              <path d={glyph.d} fill="var(--ink)" />
            </svg>
          );
        })}
      </div>
      <h1 className="font-poster text-3xl sm:text-4xl">This page has been pied</h1>
      <p className="mt-4 max-w-prose text-lg leading-relaxed">That is what printers call type spilled on the floor. The link may have lost a letter on its way to you.</p>
      <Link href="/" className={buttonVariants({ className: "mt-6 h-12 px-6 text-base" })}>Back to the press</Link>
    </div>
  );
}

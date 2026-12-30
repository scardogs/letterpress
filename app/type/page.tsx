import type { Metadata } from "next";
import { charsOf, countOf, FACES, glyphOf, nameOf, SIZES } from "@/lib/type";

export const metadata: Metadata = { title: "Type", description: "Every sort in the case: three faces, twelve ornaments and how many of each there are." };

export default function TypePage() {
  return (
    <div className="mx-auto max-w-[96rem] px-4 pt-8 pb-20 sm:px-8">
      <h1 className="font-poster text-4xl leading-[1.05] sm:text-6xl">Everything in the case</h1>
      <p className="mt-4 max-w-prose text-lg leading-relaxed">Each face comes in {SIZES.slice(0, -1).join(", ")} and {SIZES.at(-1)}-line. The figure under a letter is how many of it there are in each size.</p>
      {FACES.map((face) => (
        <section key={face.id} aria-labelledby={face.id} className="mt-14">
          <h2 id={face.id} className="font-poster text-2xl sm:text-3xl">{face.name}</h2>
          <p className="mt-1.5 max-w-prose">{face.note}</p>
          <ul className="mt-5 flex flex-wrap gap-x-1.5 gap-y-4">
            {[...charsOf(face.id)].map((char) => {
              const glyph = glyphOf(face.id, char)!;
              return (
                <li key={char} className="flex max-w-full flex-col items-center gap-1 text-sm font-semibold tabular-nums">
                  <svg viewBox={`0 0 ${glyph.w} 1000`} role="img" aria-label={nameOf(face.id, char)} className="h-16 max-w-full shadow-[0_4px_0_var(--maple-dark)] sm:h-24">
                    <rect width={glyph.w} height="1000" fill="var(--maple)" />
                    <path d={glyph.d} fill="var(--ink)" />
                  </svg>
                  <span className="mt-1">{countOf(face.id, char)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

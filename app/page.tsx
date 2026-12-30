import Image from "next/image";
import { PressBench } from "@/components/press/press-bench";
import { Rack } from "@/components/press/rack";
import { Tutorial } from "@/components/press/tutorial";
import { PrintLink } from "@/components/site/print-link";
import { decodePrint, encodePrint } from "@/lib/code";
import { readForme } from "@/lib/forme";
import { HOUSE, STARTER } from "@/lib/house";

const RUN_OF_THREE = [
  { film: 15, number: 1, caption: "Sheet 1, rollers just inked", look: "solid colour throughout" },
  { film: 9, number: 4, caption: "Sheet 4, a little salty", look: "speckled with bare paper" },
  { film: 3, number: 7, caption: "Sheet 7, nearly dry", look: "pale and streaked with wood grain" },
].map(({ caption, look, ...pull }) => ({ caption, look, code: encodePrint({ forme: HOUSE[1].print.forme, pull: { ...pull, bite: 4 } }) }));

export default async function Home({ searchParams }: PageProps<"/">) {
  const { set } = await searchParams;
  const asked = typeof set === "string" ? decodePrint(set) : null;
  const notice = set !== undefined && !asked ? "That link does not hold a print that fits this press, so here is ours instead." : undefined;
  return (
    <>
      <div className="mx-auto max-w-[96rem] px-4 pt-2 pb-16 sm:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-12 gap-y-3">
          <h1 className="font-poster text-[clamp(1.75rem,2.9vw,3.25rem)] leading-[1.05]">You have five Es. Make a poster.</h1>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="max-w-[19rem] text-base leading-snug">The type is set and the press is inked. Drag the red handle across the bed.</p>
            <Tutorial />
          </div>
        </div>
        <PressBench key={asked ? String(set) : "starter"} initial={asked?.forme ?? STARTER} notice={notice} />
      </div>

      <Rack />

      <section aria-labelledby="prints-heading" id="prints" className="mx-auto max-w-[96rem] scroll-mt-4 px-4 py-16 sm:px-8">
        <h2 id="prints-heading" className="font-poster text-3xl sm:text-4xl">Pulled in the studio</h2>
        <p className="mt-3 max-w-prose text-lg">Open one to see how it was made, or put its type back on the bed and change it.</p>
        <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 xl:grid-cols-6">
          {HOUSE.map(({ slug, code, print }) => (
            <li key={slug}><PrintLink code={code} reads={readForme(print.forme)} caption={readForme(print.forme).split(" / ").join(" ")} /></li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ink-runs-out" className="bg-sheet">
        <div className="mx-auto grid max-w-[96rem] gap-x-16 gap-y-10 px-4 py-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="max-w-prose">
            <h2 id="ink-runs-out" className="font-poster text-3xl sm:text-4xl">The press has rules</h2>
            <dl className="mt-6 space-y-5 text-[1.05rem] leading-relaxed">
              <div><dt className="font-bold">Letters run out</dt><dd>Each size of each face holds five Es, four As and a single Z. Use them up and you need another size, another face or another word.</dd></div>
              <div><dt className="font-bold">Ink runs out too</dt><dd>Every sheet takes some off the rollers. These three all came from a single inking.</dd></div>
              <div><dt className="font-bold">Two blocks cannot share a space</dt><dd>Within one colour, that is. Set a second colour and it prints on top, and where they cross you get a third.</dd></div>
            </dl>
          </div>
          <ul className="grid grid-cols-3 gap-3 sm:gap-6">
            {RUN_OF_THREE.map(({ code, caption, look }) => (
              <li key={code}>
                <Image src={`/print/${code}/image?w=480`} alt={`Last Tram poster, ${look}`} width={480} height={600} unoptimized className="w-full shadow-[0_3px_10px_rgb(0_0_0/0.3)]" />
                <p className="mt-2.5 text-sm font-semibold">{caption}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

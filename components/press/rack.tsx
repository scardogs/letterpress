"use client";

import { Button } from "@/components/ui/button";
import { PrintLink } from "@/components/site/print-link";
import { decodePrint } from "@/lib/code";
import { readForme } from "@/lib/forme";
import { clearRack, useRack } from "./rack-store";

/** Your own prints, kept in this browser only. */
export function Rack() {
  const codes = useRack();
  if (!codes.length) return null;
  return (
    <section aria-labelledby="rack-heading" className="bg-steel text-sheet">
      <div className="mx-auto max-w-[96rem] px-4 py-12 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="rack-heading" className="font-poster text-2xl sm:text-3xl">Your drying rack</h2>
            <p className="mt-2 max-w-prose">Your last twelve sheets, kept in this browser.</p>
          </div>
          <Button variant="outline" onClick={clearRack} className="border-sheet hover:bg-sheet hover:text-ink">Empty the rack</Button>
        </div>
        <ul className="mt-6 flex gap-4 overflow-x-auto pb-4">
          {codes.map((code) => {
            const print = decodePrint(code)!;
            return (
              <li key={code} className="w-36 shrink-0 sm:w-44">
                <PrintLink code={code} reads={readForme(print.forme)} caption={`Sheet ${print.pull.number}`} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

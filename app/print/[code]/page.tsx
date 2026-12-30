import { Download, FileDown } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyLink } from "@/components/site/copy-link";
import { buttonVariants } from "@/components/ui/button";
import { decodePrint, filmWords } from "@/lib/code";
import { countPieces, readForme } from "@/lib/forme";
import { css, inkOf, paperOf } from "@/lib/inks";
import { FACES } from "@/lib/type";

export async function generateMetadata({ params }: PageProps<"/print/[code]">): Promise<Metadata> {
  const print = decodePrint((await params).code);
  if (!print) return { title: "Print not found" };
  const reads = readForme(print.forme);
  return { title: reads, description: `Sheet ${print.pull.number}, set and pulled at Out of Sorts. Put the type back on the bed and make your own.` };
}

export default async function PrintPage({ params }: PageProps<"/print/[code]">) {
  const { code } = await params;
  const print = decodePrint(code);
  if (!print) notFound();
  const { forme, pull } = print;
  const reads = readForme(forme);
  const type = FACES.flatMap((face) => {
    const sizes = [...new Set(forme.runs.flatMap((run) => run.pieces.filter((p) => p.face === face.id).map((p) => p.size)))].sort((a, b) => a - b);
    return sizes.length ? [`${face.name}, ${sizes.join(" and ")}-line`] : [];
  });

  return (
    <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 pt-6 pb-20 sm:px-8 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-14">
      <Image
        src={`/print/${code}/image?w=960`}
        alt={`Letterpress print reading: ${reads}`}
        width={960}
        height={1200}
        unoptimized
        priority
        style={{ backgroundColor: css(paperOf(forme.paper).rgb) }}
        className="mx-auto w-full max-w-[calc((100svh-8rem)*0.8)] shadow-[0_18px_30px_rgb(0_0_0/0.35)]"
      />
      <div>
        <h1 className="font-poster text-3xl leading-[1.12] sm:text-4xl">
          {reads.split(" / ").map((line, i) => <span key={i} className="block">{line}</span>)}
        </h1>
        <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-6 border-t-2 border-ink [&>*]:border-b [&>*]:border-ink/30 [&>*]:py-2.5 [&>dt]:pr-2 [&>dt]:font-semibold">
          <dt>Sheet</dt><dd>Number {pull.number}</dd>
          <dt>Size</dt><dd>8 × 10 in</dd>
          <dt>Paper</dt><dd>{paperOf(forme.paper).name}</dd>
          <dt>Ink</dt>
          <dd>
            <ul className="space-y-1.5">
              {forme.runs.map((run, i) => (
                <li key={i} className="flex items-center gap-2"><span aria-hidden="true" className="size-4 border border-ink" style={{ background: css(inkOf(run.ink).rgb) }} />{inkOf(run.ink).name}</li>
              ))}
            </ul>
          </dd>
          <dt>Rollers</dt><dd>{filmWords(pull.film)}</dd>
          <dt>Type</dt><dd><ul className="space-y-1.5">{type.map((t) => <li key={t}>{t}</li>)}</ul></dd>
          <dt>Sorts used</dt><dd>{countPieces(forme)}</dd>
        </dl>
        <div className="mt-8 flex flex-wrap gap-2">
          <Link href={`/?set=${code}`} className={buttonVariants({ variant: "destructive", className: "h-12 px-6 text-base" })}>Put this type on the bed</Link>
          <a href={`/print/${code}/image?w=2400&download=1`} className={buttonVariants({ variant: "outline", className: "h-12" })}><Download />PNG at 300 dpi</a>
          <a href={`/print/${code}/plates`} className={buttonVariants({ variant: "outline", className: "h-12" })}><FileDown />Plates as PDF</a>
          <CopyLink />
        </div>
        <p className="mt-5 max-w-prose text-sm leading-relaxed">The whole print is written into this page&rsquo;s address. No account, no database. The PDF has a page for each ink, with crop marks.</p>
      </div>
    </div>
  );
}

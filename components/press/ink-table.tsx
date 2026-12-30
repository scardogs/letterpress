"use client";

import { Droplets, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { filmWords, type Pull } from "@/lib/code";
import { type Forme, MAX_RUNS } from "@/lib/forme";
import { css, type InkId, inkOf, INKS, type PaperId, paperOf, PAPERS } from "@/lib/inks";

const biteWords = (bite: number) => (bite < 2 ? "Kiss" : bite < 5 ? "Firm" : "Deep bite");

interface Props {
  forme: Forme;
  run: number;
  pull: Pull;
  onRun: (run: number) => void;
  onAddRun: () => void;
  onDropRun: () => void;
  onInk: (ink: InkId) => void;
  onPaper: (paper: PaperId) => void;
  onPull: (pull: Partial<Pull>) => void;
}

const swatch = "size-11 xl:aspect-square xl:size-auto min-w-0 rounded-[3px] border-2 border-ink/35 p-0 data-pressed:border-ink data-pressed:bg-(--swatch) data-pressed:ring-2 data-pressed:ring-ink data-pressed:ring-offset-2 data-pressed:ring-offset-enamel bg-(--swatch)";

export function InkTable({ forme, run, pull, onRun, onAddRun, onDropRun, onInk, onPaper, onPull }: Props) {
  const ink = inkOf(forme.runs[run].ink);
  return (
    <section aria-labelledby="ink-heading" className="flex flex-col gap-6">
      <h2 id="ink-heading" className="sr-only">Ink and paper</h2>

      <div className="flex flex-col gap-2">
        <span id="run-label" className="text-sm font-semibold">Colour you are setting</span>
        <ToggleGroup aria-labelledby="run-label" value={[String(run)]} onValueChange={([next]) => next && onRun(Number(next))} className="w-full flex-col items-stretch gap-1.5">
          {forme.runs.map((r, i) => (
            <ToggleGroupItem key={i} value={String(i)} className="justify-start">
              <span className="size-5 rounded-[2px] border border-sheet/60" style={{ background: css(inkOf(r.ink).rgb) }} aria-hidden="true" />
              {inkOf(r.ink).name}
              <span className="ml-auto font-normal tabular-nums">{r.pieces.length} {r.pieces.length === 1 ? "sort" : "sorts"}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex gap-1.5">
          <Button variant="outline" onClick={onAddRun} disabled={forme.runs.length >= MAX_RUNS} className="flex-1"><Plus />Add colour</Button>
          <Button variant="outline" size="icon" onClick={onDropRun} disabled={forme.runs.length === 1} aria-label={`Remove ${ink.name}`}><Trash2 /></Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span id="ink-label" className="text-sm font-semibold">Ink: <span className="font-normal">{ink.name}</span></span>
        <ToggleGroup aria-labelledby="ink-label" value={[ink.id]} onValueChange={([next]) => next && onInk(next as InkId)} className="flex-wrap gap-2 xl:grid xl:w-full xl:grid-cols-6">
          {INKS.map((i) => (
            <ToggleGroupItem key={i.id} value={i.id} aria-label={i.name} title={i.name} className={swatch} style={{ "--swatch": css(i.rgb) } as React.CSSProperties} />
          ))}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-2">
        <span id="paper-label" className="text-sm font-semibold">Paper: <span className="font-normal">{paperOf(forme.paper).name}</span></span>
        <ToggleGroup aria-labelledby="paper-label" value={[forme.paper]} onValueChange={([next]) => next && onPaper(next as PaperId)} className="flex-wrap gap-2 xl:grid xl:w-full xl:grid-cols-6">
          {PAPERS.map((p) => (
            <ToggleGroupItem key={p.id} value={p.id} aria-label={p.name} title={p.name} className={swatch} style={{ "--swatch": css(p.rgb) } as React.CSSProperties} />
          ))}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Ink on the rollers</span>
          <span>{filmWords(pull.film)}</span>
        </div>
        <div className="flex items-center gap-3">
          <Slider label="Ink on the rollers" valueText={filmWords(pull.film)} min={1} max={15} value={[pull.film]} onValueChange={(v) => onPull({ film: Array.isArray(v) ? v[0] : (v as number) })} className="py-3" />
          <Button variant="outline" size="icon" aria-label="Ink the rollers" title="Ink the rollers" onClick={() => onPull({ film: 15 })}><Droplets /></Button>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Impression</span>
          <span>{biteWords(pull.bite)}</span>
        </div>
        <Slider label="Impression" valueText={biteWords(pull.bite)} min={0} max={7} value={[pull.bite]} onValueChange={(v) => onPull({ bite: Array.isArray(v) ? v[0] : (v as number) })} className="py-3" />
      </div>
    </section>
  );
}

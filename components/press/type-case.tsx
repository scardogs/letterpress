"use client";

import { memo, type PointerEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { leftInCase, type Piece } from "@/lib/forme";
import { charsOf, countOf, type FaceId, FACES, glyphOf, nameOf, type Size, SIZES } from "@/lib/type";

const SAMPLE: Record<FaceId, string> = { gothic: "R", fat: "R", tuscan: "R", ornament: "c" };

interface Props {
  face: FaceId;
  size: Size;
  pieces: Piece[];
  mirrored: boolean;
  onFace: (face: FaceId) => void;
  onSize: (size: Size) => void;
  onTake: (char: string) => void;
  onGrab: (char: string, event: PointerEvent<HTMLButtonElement>) => void;
  onLine: (text: string) => void;
}

export const TypeCase = memo(function TypeCase({ face, size, pieces, mirrored, onFace, onSize, onTake, onGrab, onLine }: Props) {
  const [text, setText] = useState("");
  return (
    <section aria-labelledby="case-heading" className="flex min-w-0 flex-col gap-4">
      <h2 id="case-heading" className="sr-only">Type case</h2>

      <form
        className="flex flex-col gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          onLine(text);
        }}
      >
        <Label htmlFor="line" className="font-semibold">Set a line</Label>
        <div className="flex gap-2">
          <Input
            id="line"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={40}
            autoComplete="off"
            placeholder="BEES"
            disabled={face === "ornament"}
            className="h-11 rounded-[3px] border-2 border-ink bg-sheet text-base uppercase select-text placeholder:text-ink/60 md:text-base"
          />
          <Button type="submit" disabled={face === "ornament"}>Set it</Button>
        </div>
      </form>

      <div className="flex flex-col gap-1.5">
        <span id="face-label" className="text-sm font-semibold">Face</span>
        <ToggleGroup aria-labelledby="face-label" value={[face]} onValueChange={([next]) => next && onFace(next as FaceId)} className="grid w-full grid-cols-4">
          {FACES.map((f) => {
            const glyph = glyphOf(f.id, SAMPLE[f.id])!;
            return (
              <ToggleGroupItem key={f.id} value={f.id} className="h-16 min-w-0 flex-col gap-1 px-1 text-xs">
                <svg viewBox={`0 0 ${glyph.w} 1000`} className="h-6" aria-hidden="true"><path d={glyph.d} fill="currentColor" /></svg>
                {f.kind}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-1.5">
        <span id="size-label" className="text-sm font-semibold">Size in lines <span className="font-normal">(6 lines to the inch)</span></span>
        <ToggleGroup aria-labelledby="size-label" value={[String(size)]} onValueChange={([next]) => next && onSize(Number(next) as Size)} className="grid w-full grid-cols-6">
          {SIZES.map((s) => (
            <ToggleGroupItem key={s} value={String(s)} aria-label={`${s}-line`} className="min-w-0 px-1 tabular-nums">{s}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold">Drag a sort to the bed, or tap to place it</p>
        <ul className={`grid gap-[3px] rounded-[3px] bg-walnut p-[5px] ${face === "ornament" ? "grid-cols-4" : "grid-cols-7 sm:grid-cols-9 lg:grid-cols-7 xl:grid-cols-8"}`}>
          {[...charsOf(face)].map((char) => {
            const glyph = glyphOf(face, char)!;
            const left = leftInCase(pieces, face, size, char);
            const name = nameOf(face, char);
            return (
              <li key={char} className="min-w-0">
                <button
                  type="button"
                  data-sort={char}
                  aria-label={`${name}, ${left} of ${countOf(face, char)} left`}
                  aria-disabled={left === 0}
                  onPointerDown={(event) => left > 0 && onGrab(char, event)}
                  onClick={() => onTake(char)}
                  className="group flex h-[3.25rem] w-full cursor-grab touch-none flex-col items-center justify-between rounded-[2px] bg-[#6b452b] px-0.5 pt-1.5 pb-0.5 text-[11px] leading-none font-semibold text-white tabular-nums select-none hover:bg-[#7d5335] focus-visible:outline-white aria-disabled:cursor-not-allowed aria-disabled:bg-[#3a2315]"
                >
                  <svg viewBox={`0 0 ${glyph.w} 1000`} aria-hidden="true" className={`max-w-full group-aria-disabled:invisible ${glyph.w > 1800 ? "h-5" : "h-[1.65rem]"}`} style={{ transform: mirrored ? "scaleX(-1)" : undefined }}>
                    <rect width={glyph.w} height="1000" fill="var(--maple)" />
                    <path d={glyph.d} fill="var(--ink)" />
                  </svg>
                  <span aria-hidden="true">{left}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
});

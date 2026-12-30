"use client";

import { CircleHelp } from "lucide-react";
import { type ReactNode, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { boxOf, type Piece } from "@/lib/forme";
import { css, inkOf } from "@/lib/inks";
import { placeGlyph } from "@/lib/svg";
import { widthOf } from "@/lib/type";
import { SortBlock } from "./sort-block";

const KEY = "out-of-sorts:tutorial-seen";
const listeners = new Set<() => void>();
let seen: boolean | undefined;

function hasSeen(): boolean {
  if (seen === undefined) {
    try {
      seen = localStorage.getItem(KEY) !== null;
    } catch {
      seen = false;
    }
  }
  return seen;
}
function markSeen() {
  seen = true;
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Storage can be refused. The tutorial then shows again on the next visit.
  }
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// ---- Pictures, drawn with the same type as the press ----

const VIEW = { w: 192, h: 84 };
const RED = css(inkOf("red").rgb);
const YELLOW = css(inkOf("yellow").rgb);
const WORD: Piece[] = [];
for (const char of "YES") {
  const last = WORD.at(-1);
  WORD.push({ id: WORD.length + 1, face: "fat", size: 10, char, x: last ? last.x + boxOf(last).w : 0, y: 22 });
}
const wordWidth = WORD.reduce((sum, p) => sum + widthOf(p.face, p.char, p.size), 0);
for (const piece of WORD) piece.x += Math.round((VIEW.w - wordWidth) / 2);

const MIRROR = `translate(${VIEW.w} 0) scale(-1 1)`;
const Printed = () => WORD.map((piece) => {
  const { d, x, y, scale } = placeGlyph(piece);
  return <path key={piece.id} d={d} transform={`translate(${x} ${y}) scale(${scale})`} fill={RED} />;
});

function Picture({ children }: { children: ReactNode }) {
  return <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true" className="block w-full bg-steel [@media(height<30rem)]:hidden">{children}</svg>;
}

function SetPicture() {
  return (
    <Picture>
      <g transform={MIRROR}>
        {WORD.slice(0, 2).map((piece) => <SortBlock key={piece.id} piece={piece} colour={RED} />)}
        <rect {...{ x: WORD[2].x, y: WORD[2].y, width: boxOf(WORD[2]).w, height: boxOf(WORD[2]).h }} fill="none" stroke="#fff" strokeWidth="0.8" strokeDasharray="2.5 2" />
        <g className="tutorial-drop"><SortBlock piece={WORD[2]} colour={RED} /></g>
      </g>
    </Picture>
  );
}

function RollPicture() {
  const at = VIEW.w * 0.52;
  return (
    <Picture>
      <defs>
        <linearGradient id="tutorial-cylinder">
          {[["0", "#1d2321"], ["0.22", "#76837d"], ["0.38", "#dfe7e2"], ["0.55", "#97a49d"], ["0.8", "#45504b"], ["1", "#161b19"]].map(([offset, colour]) => <stop key={offset} offset={offset} stopColor={colour} />)}
        </linearGradient>
        <clipPath id="tutorial-rolled"><rect width={at} height={VIEW.h} /></clipPath>
      </defs>
      <g transform={MIRROR}>{WORD.map((piece) => <SortBlock key={piece.id} piece={piece} colour={RED} />)}</g>
      <g clipPath="url(#tutorial-rolled)">
        <rect x="16" y="8" width={VIEW.w} height={VIEW.h - 16} fill="var(--sheet)" />
        <Printed />
      </g>
      <rect x={at - 8} width="16" height={VIEW.h} fill="url(#tutorial-cylinder)" />
      <rect x={at - 4} y="26" width="8" height="32" rx="4" fill="var(--lever)" stroke="var(--ink)" strokeWidth="1" />
      <path d={`M${at + 14} 42h16m-6-6l6 6l-6 6`} fill="none" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${at + 14} 42h16m-6-6l6 6l-6 6`} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </Picture>
  );
}

function ColourPicture() {
  return (
    <Picture>
      <rect x="16" y="6" width={VIEW.w - 32} height={VIEW.h - 12} fill="var(--sheet)" />
      <circle cx={VIEW.w / 2} cy={VIEW.h / 2} r="33" fill={YELLOW} />
      <g style={{ mixBlendMode: "multiply" }}><Printed /></g>
    </Picture>
  );
}

const STEPS = [
  {
    title: "Set your letters",
    text: "Drag letters from the case onto the bed, or type a word under Set a line. They look backwards because real type is. Drag one off the bed to put it back.",
    picture: <SetPicture />,
  },
  {
    title: "Roll the press",
    text: "Drag the red handle across the bed, or press Pull a print. Your poster comes up behind the roller, the right way round.",
    picture: <RollPicture />,
  },
  {
    title: "Add a colour, then keep it",
    text: "Add colour prints a second ink over the first. When you like a sheet, choose Open this print to download it or copy its link.",
    picture: <ColourPicture />,
  },
];

/** Opens by itself on a first visit, and from its button after that. */
export function Tutorial() {
  // The server and the first paint assume it has been seen, so returning visitors never see it flash.
  const known = useSyncExternalStore(subscribe, hasSeen, () => true);
  const [asked, setAsked] = useState(false);
  const [step, setStep] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const { title, text, picture } = STEPS[step];
  const last = step === STEPS.length - 1;
  const close = () => {
    markSeen();
    setAsked(false);
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setStep(0);
          setAsked(true);
        }}
      >
        <CircleHelp />How to print
      </Button>
      <Dialog open={asked || !known} onOpenChange={(open) => !open && close()}>
        <DialogContent initialFocus={next}>
          {picture}
          <div className="p-5 sm:p-7">
            <div aria-live="polite" className="min-h-[11.5rem] sm:min-h-[9.5rem]">
              <p className="text-sm font-semibold">Step {step + 1} of {STEPS.length}</p>
              <DialogTitle className="mt-1.5">{title}</DialogTitle>
              <DialogDescription className="mt-2.5">{text}</DialogDescription>
            </div>
            <div className="mt-5 flex items-center gap-3">
              {!last && <Button variant="ghost" onClick={close} className="-ml-4">Skip</Button>}
              <span className="flex-1" />
              {step > 0 && <Button variant="outline" onClick={() => setStep(step - 1)}>Back</Button>}
              <Button ref={next} variant="destructive" onClick={() => (last ? close() : setStep(step + 1))}>{last ? "Start printing" : "Next"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

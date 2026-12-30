"use client";

import { ArrowLeft, FlipHorizontal2, Redo2, Undo2 } from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type BenchAction, benchReducer, nextPull, openBench, piecesOf } from "@/lib/bench";
import { encodePrint, filmWords, type Pull } from "@/lib/code";
import { boxOf, type Forme, lineOf, type Piece, readForme, settle } from "@/lib/forme";
import { css, inkOf } from "@/lib/inks";
import { type FaceId, Q, SHEET, type Size, widthOf } from "@/lib/type";
import { Bed } from "./bed";
import { InkTable } from "./ink-table";
import { printToCanvas } from "./local-print";
import { hangPrint } from "./rack-store";
import { SortBlock } from "./sort-block";
import { TypeCase } from "./type-case";

interface Drag {
  from: "case" | "bed";
  /** The sorts being carried, where they were picked up. A sort from the case starts at 0, 0. */
  pieces: Piece[];
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** Bed position when the drag began. */
  rect: { left: number; top: number; scale: number };
  landing: Piece[];
  over: boolean;
}

const STEP: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const ROLL_MS = 1500;
const NONE: never[] = [];

export function PressBench({ initial, notice }: { initial: Forme; notice?: string }) {
  const [bench, dispatch] = useReducer(benchReducer, initial, (forme) => {
    const opened = openBench(forme);
    return notice ? { ...opened, note: { text: notice, bad: true, at: 1 } } : opened;
  });
  const [face, setFace] = useState<FaceId>("gothic");
  const [size, setSize] = useState<Size>(10);
  const [mirrored, setMirrored] = useState(true);
  const [reach, setReach] = useState<"letter" | "line">("letter");
  const [pull, setPull] = useState<Pull>({ film: 15, bite: 4, number: 1 });
  const [phase, setPhase] = useState<"set" | "rolling" | "printed">("set");
  const [progress, setProgress] = useState(0);
  const [printed, setPrinted] = useState<{ code: string; pull: Pull } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);
  const dragged = useRef(false);
  const stop = useRef<(() => void) | null>(null);

  const pieces = piecesOf(bench);
  const forme = bench.forme;
  const reads = useMemo(() => readForme(forme), [forme]);

  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    stop.current?.();
  }, []);

  // Browsers ignore touch-action on shapes inside an SVG, so a finger on a sort would scroll the page.
  // Stopping that here, only for sorts, leaves the rest of the bed free to scroll.
  useEffect(() => {
    const svg = svgRef.current;
    const hold = (event: TouchEvent) => {
      if (event.cancelable && (event.target as Element).closest("[data-piece]")) event.preventDefault();
    };
    svg?.addEventListener("touchstart", hold, { passive: false });
    return () => svg?.removeEventListener("touchstart", hold);
  }, []);

  /** Any change to the type puts the sheet away first. */
  const edit = useCallback((action: BenchAction) => {
    setPhase((now) => (now === "printed" ? "set" : now));
    dispatch(action);
  }, []);

  // ---- Dragging type ----

  const beginDrag = useCallback((from: Drag["from"], carried: Piece[], others: Piece[], event: ReactPointerEvent) => {
    if (event.button !== 0 || !svgRef.current) return;
    dragged.current = false;
    const bounds = svgRef.current.getBoundingClientRect();
    const rect = { left: bounds.left, top: bounds.top, scale: bounds.width / SHEET.w };
    const { clientX: startX, clientY: startY, pointerId } = event;
    const taken = others.map(boxOf);

    const track = (x: number, y: number): Drag => {
      const flip = mirrored ? -1 : 1;
      let dx = ((x - startX) / rect.scale) * flip;
      let dy = (y - startY) / rect.scale;
      if (from === "case") {
        const across = (x - rect.left) / rect.scale;
        const box = boxOf(carried[0]);
        dx = (mirrored ? SHEET.w - across : across) - box.w / 2;
        dy = (y - rect.top) / rect.scale - box.h / 2;
      }
      const over = x > rect.left - 16 && x < rect.left + SHEET.w * rect.scale + 16 && y > rect.top - 16 && y < rect.top + SHEET.h * rect.scale + 16;
      const moved = carried.map((p) => ({ ...p, x: Math.round(p.x + dx), y: Math.round(p.y + dy) }));
      const rest = over ? settle(moved.map(boxOf), taken) : null;
      return {
        from, pieces: carried, startX, startY, x, y, rect, over,
        landing: rest ? moved.map((p) => ({ ...p, x: p.x + rest.dx, y: p.y + rest.dy })) : [],
      };
    };

    let latest: Drag | null = null;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (!latest && Math.hypot(e.clientX - startX, e.clientY - startY) < 5) return;
      dragged.current = true;
      latest = track(e.clientX, e.clientY);
      setDrag(latest);
    };
    const finish = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      stop.current?.();
      setDrag(null);
      if (!latest || e.type === "pointercancel") return;
      const [first] = carried;
      const [landed] = latest.landing;
      if (from === "case") {
        if (landed) edit({ type: "place", face: first.face, size: first.size, char: first.char, at: { x: landed.x, y: landed.y } });
        else if (latest.over) edit({ type: "say", text: "No room there. Drop it on a clearer part of the bed." });
      } else if (landed) edit({ type: "move", ids: carried.map((p) => p.id), dx: landed.x - first.x, dy: landed.y - first.y });
      else if (latest.over) edit({ type: "say", text: "No room there. It went back where it was." });
      else edit({ type: "remove", ids: carried.map((p) => p.id) });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    stop.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      stop.current = null;
    };
  }, [edit, mirrored]);

  const grabFromCase = useCallback(
    (char: string, event: ReactPointerEvent) => beginDrag("case", [{ id: -1, face, size, char, x: 0, y: 0 }], pieces, event),
    [beginDrag, face, pieces, size],
  );
  const grabFromBed = useCallback(
    (id: number, event: ReactPointerEvent) => {
      const ids = reach === "line" || event.shiftKey ? lineOf(pieces, id) : [id];
      dispatch({ type: "select", ids });
      beginDrag("bed", pieces.filter((p) => ids.includes(p.id)), pieces.filter((p) => !ids.includes(p.id)), event);
    },
    [beginDrag, pieces, reach],
  );
  const take = useCallback(
    (char: string) => {
      // A drag ends with a click on the same button. That one has already been dealt with.
      if (dragged.current) {
        dragged.current = false;
        return;
      }
      edit({ type: "place", face, size, char });
    },
    [edit, face, size],
  );
  const setLine = useCallback((text: string) => edit({ type: "line", text, face, size }), [edit, face, size]);

  const focusPiece = useCallback(
    (id: number) => {
      if (!bench.selected.includes(id)) dispatch({ type: "select", ids: reach === "line" ? lineOf(pieces, id) : [id] });
    },
    [bench.selected, pieces, reach],
  );
  const pieceKey = useCallback(
    (id: number, event: KeyboardEvent) => {
      const step = STEP[event.key];
      if (step) {
        event.preventDefault();
        const by = event.shiftKey ? 1 : Q;
        edit({ type: "nudge", dx: step[0] * by * (mirrored ? -1 : 1), dy: step[1] * by });
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        edit({ type: "remove", ids: bench.selected.includes(id) ? bench.selected : [id] });
        svgRef.current?.querySelector<SVGGElement>(`[data-piece]:not([data-piece="${id}"])`)?.focus();
      }
    },
    [bench.selected, edit, mirrored],
  );

  // ---- Pulling a print ----

  const ready = () => {
    if (forme.runs.every((run) => run.pieces.length === 0)) {
      edit({ type: "say", text: "There is no type on the bed. Set a line or drag some sorts over." });
      return null;
    }
    const print = { forme: { ...forme, runs: forme.runs.filter((run) => run.pieces.length) }, pull };
    printToCanvas(canvasRef.current!, print);
    setPrinted({ code: encodePrint(print), pull });
    setProgress(0);
    setPhase("rolling");
    return encodePrint(print);
  };
  const arrive = (code: string) => {
    setPhase("printed");
    setProgress(0);
    setPull(nextPull);
    hangPrint(code);
  };
  const rollFrom = (from: number, code: string) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return arrive(code);
    const start = performance.now();
    const time = ROLL_MS * (1 - from);
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / time);
      const eased = from === 0 ? t * t * (3 - 2 * t) : t;
      setProgress(from + (1 - from) * eased);
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else arrive(code);
    };
    frame.current = requestAnimationFrame(tick);
  };
  const pullPrint = () => {
    if (phase === "rolling") return;
    const code = ready();
    if (code) rollFrom(0, code);
  };
  const crank = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || phase === "rolling") return;
    event.preventDefault();
    const code = ready();
    if (!code) return;
    const roller = event.currentTarget;
    const travel = roller.parentElement!.clientWidth - roller.offsetWidth;
    const { clientX: startX, pointerId } = event;
    let at = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      // The cylinder only turns one way once it has ink under it.
      at = Math.min(1, Math.max(at, (e.clientX - startX) / travel));
      setProgress(at);
    };
    const finish = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      stop.current?.();
      if (at < 0.08) setPhase("set");
      else if (at >= 0.99) arrive(code);
      else rollFrom(at, code);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    stop.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      stop.current = null;
    };
  };

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || (event.target as HTMLElement).closest("input, textarea")) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      edit({ type: key === "y" || event.shiftKey ? "redo" : "undo" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [edit]);

  const note =
    phase === "printed" && printed
      ? `Sheet ${printed.pull.number} is off the press. ${filmWords(pull.film)} for the next one.`
      : bench.note.text || "Drag the red handle across the bed, or press Pull a print.";

  return (
    <div className="flex flex-col gap-8 select-none lg:grid lg:items-start lg:grid-cols-[minmax(19rem,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(20rem,25rem)_minmax(0,1fr)_16rem]">
      <div className="order-2 lg:order-1 lg:row-span-2 xl:row-span-1">
        <TypeCase face={face} size={size} pieces={pieces} mirrored={mirrored} onFace={setFace} onSize={setSize} onTake={take} onGrab={grabFromCase} onLine={setLine} />
      </div>

      <div className="contents lg:order-2 lg:mx-auto lg:block lg:bed-size">
        {/* On a phone the bed stays in view while you scroll through the case below it. */}
        <div className="bed-dock order-1 mx-auto bed-size lg:w-full">
        <Bed
          svgRef={svgRef}
          canvasRef={canvasRef}
          forme={forme}
          run={bench.run}
          selected={bench.selected}
          mirrored={mirrored}
          lifted={useMemo(() => (drag?.from === "bed" ? drag.pieces.map((p) => p.id) : NONE), [drag])}
          landing={drag?.landing ?? NONE}
          onGrab={grabFromBed}
          onFocusPiece={focusPiece}
          onKey={pieceKey}
          phase={phase}
          progress={progress}
          printLabel={`Your print. It reads: ${reads}`}
          onRollStart={crank}
          onEmptyBed={() => dispatch({ type: "select", ids: [] })}
        />
        </div>

        <div className="order-1 lg:mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="destructive" onClick={pullPrint} disabled={phase === "rolling"} className="h-12 px-6 text-base">
            {phase === "printed" ? "Pull another" : "Pull a print"}
          </Button>
          {phase === "printed" && printed ? (
            <>
              <Link href={`/print/${printed.code}`} className={buttonVariants({ className: "h-12" })}>Open this print</Link>
              <Button variant="outline" onClick={() => setPhase("set")} className="h-12"><ArrowLeft />Back to the type</Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="icon" aria-label="Undo" title="Undo" disabled={!bench.past.length} onClick={() => edit({ type: "undo" })}><Undo2 /></Button>
              <Button variant="outline" size="icon" aria-label="Redo" title="Redo" disabled={!bench.future.length} onClick={() => edit({ type: "redo" })}><Redo2 /></Button>
              <Button variant="outline" onClick={() => edit({ type: "clear" })}>Clear</Button>
            </>
          )}
        </div>
        <p role="status" className={`mt-3 min-h-12 text-[0.95rem] leading-snug ${bench.note.bad && phase === "set" ? "font-semibold" : ""}`}>{note}</p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span id="reach-label" className="font-semibold">Drag moves</span>
            <ToggleGroup aria-labelledby="reach-label" value={[reach]} onValueChange={([next]) => next && setReach(next as "letter" | "line")} className="gap-1">
              <ToggleGroupItem value="letter">Letter</ToggleGroupItem>
              <ToggleGroupItem value="line">Whole line</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <Toggle pressed={mirrored} onPressedChange={setMirrored}><FlipHorizontal2 className="size-4" />Mirrored, like real type</Toggle>
        </div>
        </div>
      </div>

      <div className="order-3 lg:col-start-2 xl:col-start-3">
        <InkTable
          forme={forme}
          run={bench.run}
          pull={pull}
          onRun={(run) => edit({ type: "run", run })}
          onAddRun={() => edit({ type: "add-run" })}
          onDropRun={() => edit({ type: "drop-run" })}
          onInk={(ink) => edit({ type: "ink", ink })}
          onPaper={(paper) => edit({ type: "paper", paper })}
          onPull={(change) => setPull((now) => ({ ...now, ...change }))}
        />
      </div>

      {drag && <Carried drag={drag} mirrored={mirrored} colour={css(inkOf(forme.runs[bench.run].ink).rgb)} />}
    </div>
  );
}

/** The sorts under your finger, drawn at the same scale as the bed. */
function Carried({ drag, mirrored, colour }: { drag: Drag; mirrored: boolean; colour: string }) {
  const { pieces, rect, from, x, y, startX, startY } = drag;
  const left = Math.min(...pieces.map((p) => p.x));
  const top = Math.min(...pieces.map((p) => p.y));
  const w = Math.max(...pieces.map((p) => p.x + widthOf(p.face, p.char, p.size))) - left;
  const h = Math.max(...pieces.map((p) => p.y + p.size * Q)) - top;
  const origin =
    from === "case"
      ? { x: x - (w * rect.scale) / 2, y: y - (h * rect.scale) / 2 }
      : { x: rect.left + (mirrored ? SHEET.w - left - w : left) * rect.scale + x - startX, y: rect.top + top * rect.scale + y - startY };
  return (
    <svg
      aria-hidden="true"
      viewBox={`${left} ${top} ${w} ${h}`}
      width={w * rect.scale}
      height={h * rect.scale}
      className="pointer-events-none fixed top-0 left-0 z-50 drop-shadow-[0_10px_8px_rgb(0_0_0/0.45)]"
      style={{ transform: `translate(${origin.x}px, ${origin.y}px)${mirrored ? " scaleX(-1)" : ""}`, opacity: drag.over || from === "case" ? 0.92 : 0.5 }}
    >
      {pieces.map((piece) => <SortBlock key={piece.id} piece={piece} colour={colour} />)}
    </svg>
  );
}

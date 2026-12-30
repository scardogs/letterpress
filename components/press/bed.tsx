"use client";

import { type KeyboardEvent, memo, type PointerEvent, type RefObject } from "react";
import { boxOf, describePiece, type Forme, type Piece } from "@/lib/forme";
import { css, inkOf } from "@/lib/inks";
import { placeGlyph } from "@/lib/svg";
import { Q, SHEET } from "@/lib/type";
import { PREVIEW } from "./local-print";
import { SortBlock } from "./sort-block";

interface TypeProps {
  forme: Forme;
  run: number;
  selected: number[];
  mirrored: boolean;
  lifted: number[];
  landing: Piece[];
  onGrab: (id: number, event: PointerEvent<SVGGElement>) => void;
  onFocusPiece: (id: number) => void;
  onKey: (id: number, event: KeyboardEvent<SVGGElement>) => void;
}

/** The type itself. Drawn as it will print, then flipped as a whole when you want to see it as metal and wood. */
const BedType = memo(function BedType({ forme, run, selected, mirrored, lifted, landing, onGrab, onFocusPiece, onKey }: TypeProps) {
  const colour = css(inkOf(forme.runs[run].ink).rgb);
  return (
    <g transform={mirrored ? `translate(${SHEET.w} 0) scale(-1 1)` : undefined}>
      {forme.runs.map((other, i) =>
        i === run ? null : (
          <g key={i} fill={css(inkOf(other.ink).rgb)} opacity="0.34" aria-hidden="true">
            {other.pieces.map((piece) => {
              const { d, x, y, scale } = placeGlyph(piece);
              return <path key={piece.id} d={d} transform={`translate(${x} ${y}) scale(${scale})`} />;
            })}
          </g>
        ),
      )}
      {forme.runs[run].pieces.map((piece) => {
        const box = boxOf(piece);
        const on = selected.includes(piece.id);
        return (
          <g
            key={piece.id}
            data-piece={piece.id}
            role="button"
            tabIndex={0}
            aria-label={describePiece(piece)}
            aria-pressed={on}
            opacity={lifted.includes(piece.id) ? 0.25 : undefined}
            onPointerDown={(event) => onGrab(piece.id, event)}
            onFocus={() => onFocusPiece(piece.id)}
            onKeyDown={(event) => onKey(piece.id, event)}
          >
            <SortBlock piece={piece} colour={colour} />
            <rect className="piece-focus" x={box.x + 0.4} y={box.y + 0.4} width={Math.max(0, box.w - 0.8)} height={box.h - 0.8} fill="none" stroke={on ? "#fff" : "none"} strokeWidth="0.8" />
          </g>
        );
      })}
      {landing.map((piece) => {
        const box = boxOf(piece);
        return <rect key={piece.id} x={box.x} y={box.y} width={box.w} height={box.h} fill="rgb(255 255 255 / 0.18)" stroke="#fff" strokeWidth="0.7" strokeDasharray="2 1.5" pointerEvents="none" />;
      })}
    </g>
  );
});

interface BedProps extends TypeProps {
  svgRef: RefObject<SVGSVGElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  phase: "set" | "rolling" | "printed";
  /** How far the cylinder has travelled, 0 to 1. */
  progress: number;
  printLabel: string;
  onRollStart: (event: PointerEvent<HTMLDivElement>) => void;
  onEmptyBed: () => void;
}

const GRID = Array.from({ length: 11 }, (_, i) => i + 1);

export function Bed({ svgRef, canvasRef, phase, progress, printLabel, onRollStart, onEmptyBed, ...type }: BedProps) {
  const covered = phase !== "set";
  return (
    <div className="steel-bed relative [--cyl:2rem] sm:[--cyl:2.75rem] rounded-[4px] border-[6px] border-ink px-8 py-3 shadow-[0_10px_0_var(--enamel-dark)] sm:px-12" style={{ "--roll": phase === "printed" ? 0 : progress } as React.CSSProperties}>
      <div className="relative">
        <div inert={covered}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SHEET.w} ${SHEET.h}`}
          role="group"
          aria-label="Press bed"
          className="block w-full select-none"
          onPointerDown={(event) => event.target === event.currentTarget && onEmptyBed()}
        >
          <g stroke="rgb(255 255 255 / 0.1)" strokeWidth="0.3" pointerEvents="none">
            {GRID.map((i) => <line key={`x${i}`} x1={i * 4 * Q} x2={i * 4 * Q} y1="0" y2={SHEET.h} />)}
            {[...GRID, 12, 13, 14].map((i) => <line key={`y${i}`} y1={i * 4 * Q} y2={i * 4 * Q} x1="0" x2={SHEET.w} />)}
            <rect x="0.2" y="0.2" width={SHEET.w - 0.4} height={SHEET.h - 0.4} fill="none" stroke="rgb(255 255 255 / 0.4)" strokeWidth="0.5" />
          </g>
          <BedType {...type} />
        </svg>
        </div>
        <canvas
          ref={canvasRef}
          width={PREVIEW.w}
          height={PREVIEW.h}
          role="img"
          aria-label={printLabel}
          aria-hidden={phase !== "printed"}
          className={`pointer-events-none absolute inset-0 size-full ${phase === "printed" ? "lift" : ""} ${covered ? "" : "invisible"}`}
          style={phase === "rolling" ? { clipPath: "inset(0 calc(100% - var(--roll) * 100%) 0 0)" } : undefined}
        />
      </div>
      {/* The button under the bed does the same job for keyboards and screen readers. */}
      <div
        aria-hidden="true"
        data-roller
        onPointerDown={onRollStart}
        className="cylinder absolute inset-y-[-10px] z-10 w-8 cursor-ew-resize touch-none rounded-[3px] shadow-[3px_0_8px_rgb(0_0_0/0.5)] sm:w-11"
        style={{ left: "calc(var(--roll) * (100% - var(--cyl)))" }}
      >
        <span className="absolute top-1/2 left-1/2 h-24 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-lever shadow-[inset_3px_0_0_rgb(255_255_255/0.35)] sm:w-6" />
      </div>
    </div>
  );
}

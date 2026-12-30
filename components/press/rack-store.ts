import { useSyncExternalStore } from "react";
import { decodePrint } from "@/lib/code";

const KEY = "out-of-sorts:rack";
const LIMIT = 12;
const EMPTY: string[] = [];
const listeners = new Set<() => void>();
let codes: string[] | undefined;

function read(): string[] {
  if (codes) return codes;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    codes = Array.isArray(saved) ? saved.filter((c): c is string => typeof c === "string" && decodePrint(c) !== null).slice(0, LIMIT) : EMPTY;
  } catch {
    codes = EMPTY;
  }
  return codes;
}
function write(next: string[]) {
  codes = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private windows can refuse storage. The rack still works until the page closes.
  }
  listeners.forEach((listener) => listener());
}

export const hangPrint = (code: string) => write([code, ...read().filter((c) => c !== code)].slice(0, LIMIT));
export const clearRack = () => write([]);

export function useRack(): string[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => EMPTY,
  );
}

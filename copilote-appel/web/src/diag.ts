// Petit journal partagé du panneau (événements navigateur + serveur).
import { useSyncExternalStore } from "react";

export interface DiagEvent {
  key: string;
  ts: number;
  level: "info" | "warn" | "error";
  source: string;
  message: string;
}

let items: DiagEvent[] = [];
const listeners = new Set<() => void>();
let n = 0;

export function diag(level: DiagEvent["level"], source: string, message: string, ts = Date.now(), key?: string) {
  if (key && items.some((e) => e.key === key)) return;
  items = [...items, { key: key ?? `b${++n}`, ts, level, source, message }].slice(-150);
  listeners.forEach((l) => l());
  if (level === "error") console.error(`[${source}] ${message}`);
}

export function useDiag() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => items,
  );
}

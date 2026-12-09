/**
 * Private-to-the-browser watchlist. Stores validated fighter IDs only, never
 * user identity, names or source payloads. No server, cookies or analytics.
 */
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "cornerlab:watchlist:v1";
const LIMIT = 100;
const ID = /^[0-9a-f]{16}$/;

export function parseWatchlist(raw: string | null): string[] {
  if (!raw || raw.length > 6000) return [];
  try {
    const doc: unknown = JSON.parse(raw);
    if (!Array.isArray(doc)) return [];
    const unique = new Set<string>();
    for (const item of doc) {
      if (typeof item === "string" && ID.test(item) && unique.size < LIMIT) unique.add(item);
    }
    return [...unique];
  } catch {
    return [];
  }
}

let snapshot: readonly string[] = Object.freeze([]);
let initialized = false;
const subscribers = new Set<() => void>();

function readStorage(): readonly string[] {
  if (typeof window === "undefined") return snapshot;
  try {
    return parseWatchlist(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function notify() {
  for (const fn of subscribers) fn();
}

function ensureLoaded() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  snapshot = Object.freeze(readStorage());
}

function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  snapshot = Object.freeze(readStorage());
  notify();
}

function subscribe(callback: () => void) {
  ensureLoaded();
  subscribers.add(callback);
  if (subscribers.size === 1 && typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    subscribers.delete(callback);
    if (subscribers.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getSnapshot() {
  ensureLoaded();
  return snapshot;
}

function getServerSnapshot(): readonly string[] {
  return [];
}

/** False means unavailable storage or limit exceeded; UI must not claim saved. */
export function toggleWatched(id: string): boolean {
  if (!ID.test(id) || typeof window === "undefined") return false;
  ensureLoaded();
  const next = new Set(snapshot);
  if (next.has(id)) next.delete(id);
  else if (next.size < LIMIT) next.add(id);
  else return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
  } catch {
    return false;
  }
  snapshot = Object.freeze([...next]);
  notify();
  return true;
}

export function useWatchlist(): readonly string[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Replace only with strictly validated IDs. Used for explicit account cloud merge.
 * Never clear existing favorites due to a failed network response.
 */
export function mergeWatched(ids: readonly string[]): { saved: number; total: number } | null {
  if (typeof window === "undefined") return null;
  ensureLoaded();
  const merged = new Set(snapshot);
  let added = 0;
  for (const id of ids) {
    if (!ID.test(id)) continue;
    if (merged.size >= LIMIT) break;
    if (!merged.has(id)) { merged.add(id); added++; }
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...merged]));
  } catch {
    return null;
  }
  snapshot = Object.freeze([...merged]);
  notify();
  return { saved: added, total: merged.size };
}

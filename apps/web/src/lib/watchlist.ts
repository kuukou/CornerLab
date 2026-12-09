/**
 * Scoped browser-only watchlists. No user can see another Firebase UID's
 * browser favorites when switching accounts on the same device.
 * Legacy v1 guest favorites are preserved for explicit, opt-in import.
 */
import { useSyncExternalStore } from "react";

const GUEST_KEY = "cornerlab:watchlist:v1";
const USER_PREFIX = "cornerlab:watchlist:user:v1:";
const LIMIT = 100;
const ID = /^[0-9a-f]{16}$/;
const UID = /^[A-Za-z0-9_-]{1,128}$/;
const GUEST = "guest";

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
  } catch { return []; }
}

export function storageKeyForScope(scope: string): string | null {
  if (scope === GUEST) return GUEST_KEY;
  if (scope.startsWith("user:") && UID.test(scope.slice(5))) return USER_PREFIX + scope.slice(5);
  return null;
}

// "pending" denies writes until Firebase has resolved the signed-in user.
// This prevents a signed-in user's watchlist from briefly showing as guest.
let scope = "pending";
let snapshot: readonly string[] = Object.freeze([]);
const subscribers = new Set<() => void>();

function readKey(key: string | null): readonly string[] {
  if (!key || typeof window === "undefined") return [];
  try { return parseWatchlist(window.localStorage.getItem(key)); }
  catch { return []; }
}
function notify() { for (const fn of subscribers) fn(); }
export function setWatchlistScope(uid: string | null): void {
  const next = uid === null ? GUEST : "user:" + uid;
  if (!storageKeyForScope(next)) return;
  if (next === scope) return;
  scope = next;
  snapshot = Object.freeze(readKey(storageKeyForScope(scope)));
  notify();
}
export function activeWatchlistUid(): string | null {
  return scope.startsWith("user:") ? scope.slice(5) : null;
}
export function readGuestFavorites(): readonly string[] {
  return readKey(GUEST_KEY);
}
export function getWatchlistScopeStatus(): "pending" | "guest" | "account" {
  return scope === "pending" ? "pending" : scope === GUEST ? "guest" : "account";
}

function onStorage(event: StorageEvent) {
  const key = storageKeyForScope(scope);
  if (!key || (event.key !== null && event.key !== key)) return;
  snapshot = Object.freeze(readKey(key));
  notify();
}
function subscribe(callback: () => void) {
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
function getSnapshot(): readonly string[] { return snapshot; }
function getServerSnapshot(): readonly string[] { return []; }

export function toggleWatched(id: string): boolean {
  const key = storageKeyForScope(scope);
  if (!ID.test(id) || !key || typeof window === "undefined") return false;
  const next = new Set(snapshot);
  if (next.has(id)) next.delete(id);
  else if (next.size < LIMIT) next.add(id);
  else return false;
  try { window.localStorage.setItem(key, JSON.stringify([...next])); }
  catch { return false; }
  snapshot = Object.freeze([...next]);
  notify();
  return true;
}
export function useWatchlist(): readonly string[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Merge only into current account scope: never silently bring guest favorites in. */
export function mergeWatched(ids: readonly string[]): { saved: number; total: number } | null {
  const key = storageKeyForScope(scope);
  if (!key || typeof window === "undefined") return null;
  const merged = new Set(snapshot);
  let added = 0;
  for (const id of ids) {
    if (!ID.test(id)) continue;
    if (merged.size >= LIMIT) break;
    if (!merged.has(id)) { merged.add(id); added++; }
  }
  try { window.localStorage.setItem(key, JSON.stringify([...merged])); }
  catch { return null; }
  snapshot = Object.freeze([...merged]);
  notify();
  return { saved: added, total: merged.size };
}
/** An explicit account-only import. Guest list stays untouched for safety. */
export function importGuestFavorites(uid: string): { saved: number; total: number } | null {
  if (activeWatchlistUid() !== uid) return null;
  return mergeWatched(readGuestFavorites());
}

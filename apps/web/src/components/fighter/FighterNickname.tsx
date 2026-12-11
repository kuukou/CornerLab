import { useSyncExternalStore } from "react";
import { api } from "@/data/api";

/** Shared single roster request for name labels across the whole application. */
let nicknames: ReadonlyMap<string, string> = new Map();
let started = false;
const subscribers = new Set<() => void>();
function subscribe(callback: () => void) {
  subscribers.add(callback);
  if (!started) {
    started = true;
    api.fighters().then((fighters) => {
      nicknames = new Map(fighters.filter((f) => !!f.nickname).map((f) => [f.id, f.nickname!]));
      subscribers.forEach((listener) => listener());
    }).catch(() => { /* Names remain available if the roster fails. */ });
  }
  return () => { subscribers.delete(callback); };
}
const current = () => nicknames;
const server = () => nicknames;

export function useFighterNickname(id: string | null | undefined, knownNickname?: string | null): string | null {
  const all = useSyncExternalStore(subscribe, current, server);
  return knownNickname ?? (id ? all.get(id) ?? null : null);
}

/** The nickname complements the name, never replaces it. */
export function FighterNickname({ id, nickname, className = "" }: {
  id: string | null | undefined;
  nickname?: string | null;
  className?: string;
}) {
  const resolved = useFighterNickname(id, nickname);
  if (!resolved) return null;
  return <span className={`block min-w-0 truncate text-[0.72em] font-semibold leading-snug text-accent/85 ${className}`} title={resolved}>“{resolved}”</span>;
}

export function FighterIdentity({ id, name, nickname, className = "" }: {
  id: string | null | undefined;
  name: string;
  nickname?: string | null;
  className?: string;
}) {
  return <span className={`block min-w-0 ${className}`}>
    <span className="block break-words">{name}</span>
    <FighterNickname id={id} nickname={nickname} />
  </span>;
}

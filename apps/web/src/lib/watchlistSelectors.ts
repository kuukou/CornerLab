import type { FightEvent, FighterSummary } from "@/data/schema";

export interface WatchedBout {
  eventId: string;
  eventName: string;
  date: string | null;
  fighterId: string;
  opponentId: string | null;
  opponentName: string;
  titleFight: boolean;
}

/** Source of truth: upcoming bout entries, never guessing via name similarity. */
export function upcomingForWatched(events: readonly FightEvent[], ids: readonly string[]): WatchedBout[] {
  const watched = new Set(ids);
  const unique = new Set<string>();
  const result: WatchedBout[] = [];
  for (const event of events) {
    if (event.status !== "upcoming") continue;
    for (const bout of event.bouts) {
      if (bout.result) continue;
      for (const [fighterId, opponentId, opponentName] of [
        [bout.a_id, bout.b_id, bout.b_name],
        [bout.b_id, bout.a_id, bout.a_name],
      ] as const) {
        if (!fighterId || !watched.has(fighterId)) continue;
        const key = event.id + ":" + bout.id + ":" + fighterId;
        if (unique.has(key)) continue;
        unique.add(key);
        result.push({
          eventId: event.id,
          eventName: event.name,
          date: event.date,
          fighterId,
          opponentId,
          opponentName,
          titleFight: bout.title_fight,
        });
      }
    }
  }
  return result.sort((a, b) =>
    (a.date ?? "9999").localeCompare(b.date ?? "9999") ||
    a.eventName.localeCompare(b.eventName) || a.fighterId.localeCompare(b.fighterId));
}

export function resolveFavorites(
  roster: readonly FighterSummary[],
  ids: readonly string[],
): { found: FighterSummary[]; unavailable: string[] } {
  const byId = new Map(roster.map((f) => [f.id, f]));
  return {
    found: ids.flatMap((id) => {
      const f = byId.get(id);
      return f ? [f] : [];
    }),
    unavailable: ids.filter((id) => !byId.has(id)),
  };
}

import type { FighterSummary } from "@/data/schema";

/** Precompute normalized search fields ONCE per fighters snapshot, not on each keystroke. */
const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export interface SearchRow {
  fighter: FighterSummary;
  name: string;
  nickname: string;
}

export function createFighterSearchIndex(fighters: readonly FighterSummary[]): SearchRow[] {
  return fighters.map((fighter) => ({
    fighter, name: normalize(fighter.name), nickname: normalize(fighter.nickname ?? ""),
  }));
}

/** Preserves source order and supports early exit for dropdowns. */
export function searchFighterIndex(index: readonly SearchRow[], input: string, limit = Infinity): FighterSummary[] {
  const query = normalize(input.trim());
  if (limit <= 0) return [];
  const results: FighterSummary[] = [];
  for (const row of index) {
    if (!query || row.name.includes(query) || row.nickname.includes(query)) {
      results.push(row.fighter);
      if (results.length >= limit) break;
    }
  }
  return results;
}

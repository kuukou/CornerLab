import type { FightLine, FighterProfile } from "@/data/schema";
import { opponentBeforeFight, recentOpponents, type OpponentHistory } from "./oppositionContext";

/** Caps secondary profile requests at three per side, using strict IDs. */
export function comparisonOpponentCandidates(fighter: FighterProfile): FightLine[] {
  return recentOpponents(fighter, 3);
}

/** Keep only opponent history from before the exact historical meeting. */
export function comparisonOpponentRecords(
  candidates: readonly FightLine[],
  results: readonly PromiseSettledResult<FighterProfile>[],
): { rows: OpponentHistory[]; unavailable: number } {
  const rows = candidates.flatMap((fight, index) => {
    const result = results[index];
    if (!result || result.status !== "fulfilled") return [];
    const record = opponentBeforeFight(fight, result.value);
    return record ? [record] : [];
  });
  return { rows, unavailable: candidates.length - rows.length };
}

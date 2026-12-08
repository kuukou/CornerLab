/**
 * Opposition context (PR20): descriptive historical UFC information ONLY.
 * Never label win percentage as strength or predict an outcome.
 * Strictly exclude fights on/after the matchup date ("as of" protection).
 */
import type { FightLine, FighterProfile } from "@/data/schema";

export interface RoundFinish {
  round: number;
  wins: number;
  losses: number;
}
export interface RoundSummary {
  finishes: RoundFinish[];
  decisionWins: number;
  decisionLosses: number;
  otherOutcomes: number;
  unknownRound: number;
  eligibleFinishes: number;
  totalCompleted: number;
}
export interface OpponentHistory {
  fightId: string;
  date: string;
  opponentId: string;
  opponentName: string;
  outcome: FightLine["outcome"];
  priorWins: number;
  priorLosses: number;
  priorDraws: number;
  priorNoContests: number;
  priorTotal: number;
}

function completed(fight: FightLine): boolean {
  return fight.outcome !== "upcoming";
}

function finishMethod(value: string | null): boolean {
  if (!value) return false;
  const method = value.toUpperCase();
  return method.startsWith("KO") || method.startsWith("TKO") || method.startsWith("SUB");
}

/** Finish is known only with KO/TKO or submission method; a decision in R3 is NOT a R3 finish. */
export function summarizeFinishingRounds(fights: readonly FightLine[]): RoundSummary {
  const finishes: RoundFinish[] = Array.from({ length: 5 }, (_, i) => ({
    round: i + 1, wins: 0, losses: 0,
  }));
  let decisionWins = 0;
  let decisionLosses = 0;
  let unknownRound = 0;
  let otherOutcomes = 0;
  let eligibleFinishes = 0;
  let totalCompleted = 0;
  const seen = new Set<string>();

  for (const fight of fights) {
    if (!completed(fight) || seen.has(fight.fight_id)) continue;
    seen.add(fight.fight_id);
    totalCompleted++;
    if (fight.outcome !== "win" && fight.outcome !== "loss") {
      otherOutcomes++;
      continue;
    }
    if (!finishMethod(fight.method)) {
      if ((fight.method ?? "").toUpperCase().includes("DEC")) {
        if (fight.outcome === "win") decisionWins++;
        else decisionLosses++;
      } else {
        otherOutcomes++;
      }
      continue;
    }
    if (fight.round === null || !Number.isInteger(fight.round) ||
        fight.round < 1 || fight.round > 5) {
      unknownRound++;
      continue;
    }
    const bucket = finishes[fight.round - 1]!;
    if (fight.outcome === "win") bucket.wins++;
    else bucket.losses++;
    eligibleFinishes++;
  }
  return {
    finishes, decisionWins, decisionLosses, otherOutcomes,
    unknownRound, eligibleFinishes, totalCompleted,
  };
}

/** Most recent distinct dated UFC opponents with verified IDs, capped at five remote profiles. */
export function recentOpponents(fighter: FighterProfile, max = 5): FightLine[] {
  const seenIds = new Set<string>();
  const seenFights = new Set<string>();
  return [...fighter.fights]
    .filter((f) => completed(f) &&
      typeof f.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f.date) &&
      typeof f.opponent_id === "string" && /^[0-9a-f]{16}$/.test(f.opponent_id) &&
      f.opponent_id !== fighter.id)
    .sort((a, b) => b.date!.localeCompare(a.date!) || b.fight_id.localeCompare(a.fight_id))
    .filter((f) => {
      if (seenIds.has(f.opponent_id!) || seenFights.has(f.fight_id)) return false;
      seenIds.add(f.opponent_id!);
      seenFights.add(f.fight_id);
      return true;
    })
    .slice(0, max);
}

/**
 * Opponent's UFC record BEFORE the dated fight, using opponent's own history.
 * Same-day fights are excluded conservatively, as UTC time/order is unknown.
 * A historical sample may not cover all professional fights.
 */
export function opponentBeforeFight(fight: FightLine, opponent: FighterProfile): OpponentHistory | null {
  if (!fight.date || !fight.opponent_id || opponent.id !== fight.opponent_id ||
      !/^\d{4}-\d{2}-\d{2}$/.test(fight.date) || !completed(fight)) return null;
  const unique = new Set<string>();
  const prior = opponent.fights.filter((f) => {
    if (!completed(f) || !f.date || f.date >= fight.date! || unique.has(f.fight_id)) return false;
    unique.add(f.fight_id);
    return true;
  });
  return {
    fightId: fight.fight_id,
    date: fight.date,
    opponentId: opponent.id,
    opponentName: fight.opponent_name,
    outcome: fight.outcome,
    priorWins: prior.filter((f) => f.outcome === "win").length,
    priorLosses: prior.filter((f) => f.outcome === "loss").length,
    priorDraws: prior.filter((f) => f.outcome === "draw").length,
    priorNoContests: prior.filter((f) => f.outcome === "nc").length,
    priorTotal: prior.length,
  };
}

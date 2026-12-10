/** Evidence-first evolution of UFC fighters.
 *
 * Always take completed, dated, unique fights from the same validated snapshot
 * used by fighter pages. No per-minute extrapolation of per-bout totals, no
 * simulated results and no interpretation of small-sample deltas as predictions.
 */
import type { FightLine, FighterProfile } from "@/data/schema";
import { completedDatedFights } from "./fightIntelligence";

export const EVOLUTION_WINDOW = 5;
export type EvolutionMetric = "sig_strikes" | "sig_strikes_against" | "takedowns" | "sub_attempts";
export type EvolutionResult = "win" | "loss" | "draw" | "nc";
export interface EvolutionPoint {
  fightId: string;
  date: string;
  opponent: string;
  opponentId: string | null;
  event: string;
  result: EvolutionResult;
  method: string | null;
  round: number | null;
  strikes: number | null;
  absorbed: number | null;
  takedowns: number | null;
  submissions: number | null;
}
export interface EvolutionTrend {
  metric: EvolutionMetric;
  latestMean: number;
  previousMean: number;
  latestCount: number;
  previousCount: number;
  delta: number;
  deltaPct: number | null;
}
export interface EvolutionRound {
  round: number;
  meanStrikes: number;
  meanAbsorbed: number;
  count: number;
}
export interface EvolutionReport {
  recent: EvolutionPoint[];
  historyCount: number;
  outcomes: { wins: number; losses: number; draws: number; nc: number };
  streak: { result: "win" | "loss"; count: number } | null;
  trends: EvolutionTrend[];
  rounds: EvolutionRound[];
}

const valid = (v: number | null | undefined): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;

const get = (fight: FightLine, metric: EvolutionMetric): number | null =>
  valid(fight[metric]) ? fight[metric] : null;

function meanOf(fights: FightLine[], metric: EvolutionMetric): { mean: number | null; n: number } {
  const observed = fights.map((fight) => get(fight, metric)).filter(valid);
  return {
    mean: observed.length ? observed.reduce((sum, value) => sum + value, 0) / observed.length : null,
    n: observed.length,
  };
}

function streakOf(fights: FightLine[]): EvolutionReport["streak"] {
  const first = fights[0]?.outcome;
  // An inconclusive result breaks a consecutive win/loss sequence.
  if (first !== "win" && first !== "loss") return null;
  let count = 0;
  for (const fight of fights) {
    if (fight.outcome !== first) break;
    count++;
  }
  return { result: first, count };
}

function verifiedRounds(fights: FightLine[]): EvolutionRound[] {
  const eligible = fights.filter((fight) => {
    if (!Number.isInteger(fight.round) || fight.round === null || fight.round < 1 ||
        !fight.rounds || fight.rounds.length !== fight.round) return false;
    const indices = fight.rounds.map((row) => row.round).sort((a, b) => a - b);
    return indices.every((value, index) => value === index + 1);
  });
  return [1, 2, 3, 4, 5].flatMap((round) => {
    const rows = eligible
      .map((fight) => fight.rounds?.find((item) => item.round === round))
      .filter((row): row is NonNullable<typeof row> => row !== undefined && valid(row.sig_strikes) && valid(row.sig_strikes_against));
    // Require two bouts for a meaningful round average.
    if (rows.length < 2) return [];
    const strikeTotal = rows.reduce((sum, row) => sum + row.sig_strikes!, 0);
    const absorbedTotal = rows.reduce((sum, row) => sum + row.sig_strikes_against!, 0);
    return [{ round, count: rows.length, meanStrikes: strikeTotal / rows.length,
      meanAbsorbed: absorbedTotal / rows.length }];
  });
}

export function fighterEvolution(fighter: FighterProfile): EvolutionReport {
  const ordered = completedDatedFights(fighter);
  const recentFights = ordered.slice(0, EVOLUTION_WINDOW);
  const previousFights = ordered.slice(EVOLUTION_WINDOW, 2 * EVOLUTION_WINDOW);

  const metrics: EvolutionMetric[] = [
    "sig_strikes", "sig_strikes_against", "takedowns", "sub_attempts",
  ];
  const trends = ordered.length >= 2 * EVOLUTION_WINDOW ? metrics.flatMap((metric) => {
    const latest = meanOf(recentFights, metric);
    const previous = meanOf(previousFights, metric);
    if (latest.n < 3 || previous.n < 3 || latest.mean === null || previous.mean === null) return [];
    const delta = latest.mean - previous.mean;
    return [{
      metric, latestMean: latest.mean, previousMean: previous.mean,
      latestCount: latest.n, previousCount: previous.n, delta,
      deltaPct: previous.mean > 0 ? delta / previous.mean * 100 : null,
    }];
  }) : [];

  const outcomes = {
    wins: recentFights.filter((x) => x.outcome === "win").length,
    losses: recentFights.filter((x) => x.outcome === "loss").length,
    draws: recentFights.filter((x) => x.outcome === "draw").length,
    nc: recentFights.filter((x) => x.outcome === "nc").length,
  };
  const recent = [...recentFights].reverse().map((f): EvolutionPoint => ({
    fightId: f.fight_id,
    date: f.date!,
    opponent: f.opponent_name,
    opponentId: f.opponent_id,
    event: f.event_name,
    result: f.outcome as EvolutionResult,
    method: f.method,
    round: f.round,
    strikes: get(f, "sig_strikes"),
    absorbed: get(f, "sig_strikes_against"),
    takedowns: get(f, "takedowns"),
    submissions: get(f, "sub_attempts"),
  }));
  return {
    recent,
    historyCount: ordered.length,
    outcomes,
    streak: streakOf(ordered),
    trends,
    rounds: verifiedRounds(recentFights),
  };
}

export const EVOLUTION_METRICS: {
  value: EvolutionMetric; label: string; short: string; unit: string; better: "higher" | "lower";
}[] = [
  { value: "sig_strikes", label: "Golpes conectados", short: "Conectados", unit: "golpes/luta", better: "higher" },
  { value: "sig_strikes_against", label: "Golpes recebidos", short: "Recebidos", unit: "golpes/luta", better: "lower" },
  { value: "takedowns", label: "Quedas conectadas", short: "Quedas", unit: "quedas/luta", better: "higher" },
  { value: "sub_attempts", label: "Tentativas de finalização", short: "Finalizações", unit: "tentativas/luta", better: "higher" },
];

export const pointMetric = (point: EvolutionPoint, metric: EvolutionMetric): number | null =>
  ({ sig_strikes: point.strikes, sig_strikes_against: point.absorbed,
     takedowns: point.takedowns, sub_attempts: point.submissions })[metric];

export const trendStatus = (trend: EvolutionTrend): "up" | "down" | "flat" =>
  Math.abs(trend.delta) < .000001 ? "flat" : trend.delta > 0 ? "up" : "down";

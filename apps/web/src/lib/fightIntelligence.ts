/**
 * Fight Intelligence v1 — descriptive only.
 *
 * Uses the published, validated FighterProfile snapshot. Never estimates
 * win probabilities, adjusts by opponent level without data, or changes ETL.
 * Nulls stay missing; only completed dated fights enter recent samples.
 */
import type { FightLine, FighterProfile } from "@/data/schema";
import { edge, metricByKey } from "./metrics";

export type InsightGroup = "striking" | "grappling";

export interface MetricSignal {
  key: string;
  group: InsightGroup;
  label: string;
  /** The side with the numerically preferable recorded average, NOT a fight favorite. */
  side: "a" | "b";
  aValue: string;
  bValue: string;
  explanation: string;
}

export interface RecentResults {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  noContests: number;
}

export interface VolumeWindow {
  key: "sig_strikes" | "takedowns";
  label: string;
  latestAverage: number;
  previousAverage: number;
  latestSample: number;
  previousSample: number;
}

export interface RoundVolume {
  round: number;
  average: number;
  sample: number;
}

export interface FighterRecent {
  name: string;
  id: string;
  ufcFights: number;
  results: RecentResults;
  windows: VolumeWindow[];
  roundVolume: RoundVolume[];
}

export interface FightIntelligenceReport {
  signals: MetricSignal[];
  enoughCareerSample: boolean;
  a: FighterRecent;
  b: FighterRecent;
}

const RECENT_LIMIT = 5;
const MIN_CAREER_FIGHTS = 5;

/**
 * Only chronological completed UFC fights with known dates; no upcoming
 * fights and no ambiguous, repeated IDs (source might duplicate fight lines).
 */
export function completedDatedFights(fighter: FighterProfile): FightLine[] {
  const seen = new Set<string>();
  return fighter.fights
    .filter((fight) => fight.outcome !== "upcoming" && typeof fight.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(fight.date))
    .sort((a, b) =>
      (b.date ?? "").localeCompare(a.date ?? "") || b.fight_id.localeCompare(a.fight_id))
    .filter((fight) => {
      if (seen.has(fight.fight_id)) return false;
      seen.add(fight.fight_id);
      return true;
    });
}

function nonnegative(v: number | null): v is number {
  return v !== null && typeof v === "number" && Number.isFinite(v) && v >= 0;
}

function sampleMean(fights: FightLine[], key: "sig_strikes" | "takedowns") {
  const values = fights.map((f) => f[key]).filter(nonnegative);
  return { count: values.length, mean: values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : null };
}

/**
 * Three most recent fights vs. the preceding three, never compared across
 * athletes. Counts per FIGHT are not rates per minute: bout duration matters.
 * At least 2 observed numeric values are required in each 3-fight window.
 */
export function recentVolumeWindows(fighter: FighterProfile): VolumeWindow[] {
  const dated = completedDatedFights(fighter);
  if (dated.length < 6) return [];
  const latest = dated.slice(0, 3);
  const previous = dated.slice(3, 6);
  const defs = [
    { key: "sig_strikes" as const, label: "Golpes significativos conectados" },
    { key: "takedowns" as const, label: "Quedas conectadas" },
  ];
  return defs.flatMap(({ key, label }) => {
    const a = sampleMean(latest, key);
    const b = sampleMean(previous, key);
    if (a.count < 2 || b.count < 2 || a.mean === null || b.mean === null) return [];
    return [{
      key, label, latestAverage: a.mean, previousAverage: b.mean,
      latestSample: a.count, previousSample: b.count,
    }];
  });
}

/**
 * Verified historical round counts, last five completed dated UFC fights.
 * Only publish samples from fights with complete round sequences up to their
 * known final round. No minute normalization and no extrapolated numbers.
 */
export function verifiedRoundVolume(fighter: FighterProfile): RoundVolume[] {
  const fights = completedDatedFights(fighter).slice(0, RECENT_LIMIT);
  const complete = fights.filter((fight) => {
    if (fight.round === null || !Number.isInteger(fight.round) || fight.round < 1 ||
        !fight.rounds || fight.rounds.length !== fight.round) return false;
    const numbers = new Set(fight.rounds.map((row) => row.round));
    return numbers.size === fight.round &&
      Array.from({ length: fight.round }, (_, i) => i + 1).every((n) => numbers.has(n));
  });
  return [1, 2, 3, 4, 5].flatMap((round) => {
    const values = complete
      .map((fight) => fight.rounds!.find((r) => r.round === round)?.sig_strikes)
      .filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0);
    if (values.length < 2) return [];
    return [{ round, sample: values.length, average: values.reduce((a, b) => a + b, 0) / values.length }];
  });
}

export function fighterRecent(fighter: FighterProfile): FighterRecent {
  const dated = completedDatedFights(fighter);
  const last = dated.slice(0, RECENT_LIMIT);
  const results = {
    total: last.length,
    wins: last.filter((f) => f.outcome === "win").length,
    losses: last.filter((f) => f.outcome === "loss").length,
    draws: last.filter((f) => f.outcome === "draw").length,
    noContests: last.filter((f) => f.outcome === "nc").length,
  };
  return {
    name: fighter.name,
    id: fighter.id,
    ufcFights: fighter.derived.ufc_fights,
    results,
    windows: recentVolumeWindows(fighter),
    roundVolume: verifiedRoundVolume(fighter),
  };
}

const ANALYSIS_METRICS: { key: string; group: InsightGroup }[] = [
  { key: "slpm", group: "striking" },
  { key: "acc", group: "striking" },
  { key: "sapm", group: "striking" },
  { key: "sdef", group: "striking" },
  { key: "diff", group: "striking" },
  { key: "td", group: "grappling" },
  { key: "tdacc", group: "grappling" },
  { key: "tddef", group: "grappling" },
  { key: "sub", group: "grappling" },
];

/**
 * Rank numerical differences only for card layout (not a predictive score).
 * At most two signals per group, three total. No inferred advantage for
 * fighters with fewer than five completed UFC bouts recorded.
 */
export function fightIntelligence(a: FighterProfile, b: FighterProfile): FightIntelligenceReport {
  const enoughCareerSample = a.derived.ufc_fights >= MIN_CAREER_FIGHTS &&
    b.derived.ufc_fights >= MIN_CAREER_FIGHTS;
  const candidates: (MetricSignal & { rank: number; index: number })[] = [];
  if (enoughCareerSample) {
    for (const [index, { key, group }] of ANALYSIS_METRICS.entries()) {
      const def = metricByKey[key];
      if (!def || !def.scaleMax || def.higherIsBetter === null) continue;
      const av = def.get(a);
      const bv = def.get(b);
      if (av === null || bv === null || !Number.isFinite(av) || !Number.isFinite(bv)) continue;
      const side = edge(def, av, bv);
      if (!side) continue;
      candidates.push({
        key, group, side, index,
        label: def.short ?? def.label,
        aValue: def.format(av), bValue: def.format(bv),
        explanation: def.description,
        rank: Math.abs(av - bv) / def.scaleMax,
      });
    }
  }
  candidates.sort((x, y) => y.rank - x.rank || x.index - y.index);
  const used = { striking: 0, grappling: 0 };
  const chosen: MetricSignal[] = [];
  for (const candidate of candidates) {
    if (chosen.length === 3) break;
    if (used[candidate.group] >= 2) continue;
    used[candidate.group]++;
    const { rank: _rank, index: _index, ...signal } = candidate;
    // rank/index are intentionally never exposed as predictive importance.
    void _rank;
    void _index;
    chosen.push(signal);
  }
  return {
    signals: chosen, enoughCareerSample,
    a: fighterRecent(a), b: fighterRecent(b),
  };
}

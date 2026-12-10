/**
 * Fight IQ 2.0 — transparent, deterministic comparison score.
 * NOT a validated win probability, opponent-strength model or betting odds.
 * The experimental index uses a frozen, symmetric, historically trained
 * contrast scale. Stats themselves come from validated UFC fight profiles.
 */
import type { FighterProfile } from "@/data/schema";
import { completedDatedFights } from "./fightIntelligence";

export type Signal = {
  key: string;
  label: string;
  aValue: string;
  bValue: string;
  leader: "a" | "b" | null;
  weight: number;
  impact: number;
  kind: "career" | "recent";
};
export type SimulatedShare = {
  a: number;
  b: number;
  metrics: string[];
  observations: [number, number];
  signals: Signal[];
  recentIncluded: boolean;
};
type Metric = {
  key: string;
  label: string;
  a: number | null;
  b: number | null;
  scale: number;
  weight: number;
  reverse?: boolean;
  format?: (v: number) => string;
  kind?: "career" | "recent";
};
const finite = (v: number | null): v is number => v !== null && Number.isFinite(v) && v >= 0;
const decimal = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const percent = (v: number) => (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 0 }) + "%";

/**
 * Frozen using ONLY eligible pre-2023 UFC bouts (n=1764) on the historical
 * SQLite SHA256 73b0e26ffd652e2c74ca16ee9fad99bc19f585c820fd04a75a0e31c0f8e788e6.
 * Research run: https://github.com/kuukou/CornerLab/actions/runs/48567082587
 *
 * No intercept: swapping fighters yields complementary shares and a tied
 * matchup remains 50/50. Re-evaluated across untouched 2023–25 holdouts.
 * This scales an EXPERIMENTAL ADVANTAGE INDEX, not a win probability.
 */
export const FIGHT_IQ_CONTRAST_SLOPE = 2.408016;
export const FIGHT_IQ_SCALE_REVISION = "pre2023-symmetric-v1";

export function scaleExperimentalAdvantage(legacyShare: number): number {
  // Fraction, not percentage. Fail closed for corrupt inputs.
  if (!Number.isFinite(legacyShare) || legacyShare < 0 || legacyShare > 1) return 0.5;
  const p = Math.max(0.000001, Math.min(0.999999, legacyShare));
  const logOdds = Math.log(p / (1 - p));
  const scaled = 1 / (1 + Math.exp(-FIGHT_IQ_CONTRAST_SLOPE * logOdds));
  // Keep the existing conservative band for far-out-of-sample matchups.
  return Math.max(.3, Math.min(.7, scaled));
}


/** Five latest dated, decisive UFC results (not an all-time record).
 * Require all five most recent completed dated fights to be wins/losses,
 * otherwise omit the form signal entirely. No unknown/NC imputation.
 */
export function recentFormRate(fighter: FighterProfile): { wins: number; total: 5; rate: number } | null {
  if (!Array.isArray(fighter.fights)) return null;
  const five = completedDatedFights(fighter).slice(0, 5);
  if (five.length !== 5 || five.some((f) => f.outcome !== "win" && f.outcome !== "loss")) return null;
  const wins = five.filter((f) => f.outcome === "win").length;
  return { wins, total: 5, rate: wins / 5 };
}

/** Calibrated probabilities are explicitly out of scope until temporal backtesting. */
export function simulateMatchup(a: FighterProfile, b: FighterProfile): SimulatedShare | null {
  if (a.id === b.id || a.derived.ufc_fights < 5 || b.derived.ufc_fights < 5) return null;

  const metrics: Metric[] = [
    { key: "strikes", label: "Golpes conectados/min", a: a.career.sig_strikes_landed_per_min, b: b.career.sig_strikes_landed_per_min, scale: 5, weight: 1.2 },
    { key: "absorbed", label: "Golpes absorvidos/min", a: a.career.sig_strikes_absorbed_per_min, b: b.career.sig_strikes_absorbed_per_min, scale: 5, weight: 1.0, reverse: true },
    { key: "accuracy", label: "Precisão de golpes", a: a.career.sig_strike_accuracy, b: b.career.sig_strike_accuracy, scale: .35, weight: .8, format: percent },
    { key: "defense", label: "Defesa de golpes", a: a.career.sig_strike_defense, b: b.career.sig_strike_defense, scale: .35, weight: .9, format: percent },
    { key: "takedowns", label: "Quedas/15 min", a: a.career.takedowns_per_15, b: b.career.takedowns_per_15, scale: 4, weight: .8 },
    { key: "tddef", label: "Defesa de quedas", a: a.career.takedown_defense, b: b.career.takedown_defense, scale: .35, weight: .9, format: percent },
    { key: "submissions", label: "Finalizações tentadas/15 min", a: a.career.submissions_per_15, b: b.career.submissions_per_15, scale: 2, weight: .5 },
  ];
  const availableCareer = metrics.filter((m) => finite(m.a) && finite(m.b));
  if (availableCareer.length < 5) return null;

  const ra = recentFormRate(a), rb = recentFormRate(b);
  if (ra && rb) {
    metrics.push({
      key: "recent", label: "Vitórias nas últimas 5 lutas", a: ra.rate, b: rb.rate,
      scale: 1, weight: .65, kind: "recent",
      format: (v) => String(Math.round(v * 5)) + "/5",
    });
  }
  const usable = metrics.filter((m) => finite(m.a) && finite(m.b));
  const signals: Signal[] = usable.map((m) => {
    const normalized = Math.max(-1, Math.min(1, (m.a! - m.b!) / m.scale));
    const direction = m.reverse ? -1 : 1;
    const impact = normalized * direction * m.weight;
    return {
      key: m.key,
      label: m.label,
      aValue: (m.format ?? decimal)(m.a!),
      bValue: (m.format ?? decimal)(m.b!),
      leader: impact > 0 ? "a" as const : impact < 0 ? "b" as const : null,
      weight: m.weight,
      impact,
      kind: m.kind ?? "career",
    };
  });
  const weightedSum = signals.reduce((sum, s) => sum + s.impact, 0);
  const weights = signals.reduce((sum, s) => sum + s.weight, 0);
  // Historical backtests evaluate the original index rounded to 0.1 p.p.
  const legacy = Math.round((50 + 20 * weightedSum / weights) * 10) / 1000;
  // Amplification is based on earlier UFC results, never an arbitrary multiplier.
  const score = Math.round(scaleExperimentalAdvantage(legacy) * 1000) / 10;
  return {
    a: score,
    b: Math.round((100 - score) * 10) / 10,
    metrics: usable.map((m) => m.label),
    observations: [a.derived.ufc_fights, b.derived.ufc_fights],
    signals,
    recentIncluded: !!ra && !!rb,
  };
}

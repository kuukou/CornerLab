/**
 * Experimental, uncalibrated matchup score. The displayed shares are derived
 * from actual career metrics; they are NOT validated winning probabilities.
 * Missing data are never imputed as wins, losses or zero.
 */
import type { FighterProfile } from "@/data/schema";

export type SimulatedShare = {
  a: number;
  b: number;
  metrics: string[];
  observations: [number, number];
};

type Metric = { label: string; a: number | null; b: number | null; scale: number; weight: number; reverse?: boolean };

const finite = (value: number | null): value is number => value !== null && Number.isFinite(value);

export function simulateMatchup(a: FighterProfile, b: FighterProfile): SimulatedShare | null {
  if (a.id === b.id || a.derived.ufc_fights < 5 || b.derived.ufc_fights < 5) return null;

  const metrics: Metric[] = [
    { label: "Golpes significativos/min", a: a.career.sig_strikes_landed_per_min, b: b.career.sig_strikes_landed_per_min, scale: 5, weight: 1.2 },
    { label: "Golpes absorvidos/min", a: a.career.sig_strikes_absorbed_per_min, b: b.career.sig_strikes_absorbed_per_min, scale: 5, weight: 1.0, reverse: true },
    { label: "Precisão de golpes", a: a.career.sig_strike_accuracy, b: b.career.sig_strike_accuracy, scale: 0.35, weight: 0.8 },
    { label: "Defesa de golpes", a: a.career.sig_strike_defense, b: b.career.sig_strike_defense, scale: 0.35, weight: 0.9 },
    { label: "Quedas/15 min", a: a.career.takedowns_per_15, b: b.career.takedowns_per_15, scale: 4, weight: 0.8 },
    { label: "Defesa de quedas", a: a.career.takedown_defense, b: b.career.takedown_defense, scale: 0.35, weight: 0.9 },
    { label: "Finalizações tentadas/15 min", a: a.career.submissions_per_15, b: b.career.submissions_per_15, scale: 2, weight: 0.5 },
  ];
  const usable = metrics.filter((m) => finite(m.a) && finite(m.b) && m.a >= 0 && m.b >= 0);
  if (usable.length < 5) return null;

  let score = 0, weights = 0;
  for (const m of usable) {
    // Stable, dimensionless capped difference; no external randomness.
    const difference = Math.max(-1, Math.min(1, (m.a! - m.b!) / m.scale));
    score += difference * (m.reverse ? -1 : 1) * m.weight;
    weights += m.weight;
  }
  // Conservative ±20 percentage points, to avoid strong claims based on an uncalibrated rule.
  const percentage = Math.round((50 + 20 * score / weights) * 10) / 10;
  return {
    a: percentage,
    b: Math.round((100 - percentage) * 10) / 10,
    metrics: usable.map((metric) => metric.label),
    observations: [a.derived.ufc_fights, b.derived.ufc_fights],
  };
}

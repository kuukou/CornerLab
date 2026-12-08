/**
 * Pure Data Lab selector. Rankings are descriptive, not skill scores or
 * predictions. All metrics come from the signed career snapshot.
 */
import type { LabMetricKey, LabRow } from "@/data/labSchema";
import { metricByKey } from "./metrics";

export type LabMinFights = 5 | 10 | 20;
export interface LabFilters {
  query: string;
  weightClass: string;
  lastFightYear: string;
  minFights: LabMinFights;
  metric: LabMetricKey;
}

export interface LabSelection {
  /** All records passing name/category/year filters, before sample validation. */
  candidateCount: number;
  /** Records with sufficient UFC bouts, wins where applicable, and metric data. */
  eligibleCount: number;
  excludedCount: number;
  ranked: LabRow[];
}

export function normalizeLabSearch(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
}

export function isEligibleForLab(row: LabRow, metric: LabMetricKey, minFights: LabMinFights): boolean {
  const value = row.metrics[metric];
  return row.ufc_fights >= minFights &&
    (metric !== "finish" || row.ufc_wins >= 3) &&
    value !== null && Number.isFinite(value);
}

/** Category/last-fight filters do not recalculate career stats for that period. */
export function selectLab(rows: readonly LabRow[], filters: LabFilters): LabSelection {
  const q = normalizeLabSearch(filters.query.trim());
  const candidates = rows.filter((row) =>
    (!filters.weightClass || row.weight_class === filters.weightClass) &&
    (!filters.lastFightYear || row.last_fight_date?.slice(0, 4) === filters.lastFightYear) &&
    (!q || normalizeLabSearch(row.name).includes(q) ||
      (row.nickname !== null && normalizeLabSearch(row.nickname).includes(q)))
  );
  const eligible = candidates.filter((row) => isEligibleForLab(row, filters.metric, filters.minFights));
  const higherIsBetter = metricByKey[filters.metric]?.higherIsBetter !== false;
  const ranked = [...eligible].sort((a, b) => {
    const av = a.metrics[filters.metric]!;
    const bv = b.metrics[filters.metric]!;
    const comparison = higherIsBetter ? bv - av : av - bv;
    return comparison || a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id);
  });
  return {
    candidateCount: candidates.length,
    eligibleCount: ranked.length,
    excludedCount: candidates.length - ranked.length,
    ranked,
  };
}

export function yearsWithActivity(rows: readonly LabRow[]): string[] {
  return [...new Set(rows.map((f) => f.last_fight_date?.slice(0, 4))
    .filter((date): date is string => !!date))].sort().reverse();
}

export function categoriesInLab(rows: readonly LabRow[]): string[] {
  const ORDER = [
    "Strawweight", "Flyweight", "Bantamweight", "Featherweight",
    "Lightweight", "Welterweight", "Middleweight", "Light Heavyweight", "Heavyweight",
    "Women's Strawweight", "Women's Flyweight", "Women's Bantamweight",
    "Women's Featherweight", "Catch Weight", "Open Weight",
  ];
  const found = new Set(rows.map((r) => r.weight_class).filter((c): c is string => !!c));
  return [...found].sort((a, b) =>
    (ORDER.indexOf(a) === -1 ? ORDER.length : ORDER.indexOf(a)) -
    (ORDER.indexOf(b) === -1 ? ORDER.length : ORDER.indexOf(b)) || a.localeCompare(b));
}

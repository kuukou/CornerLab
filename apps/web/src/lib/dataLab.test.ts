import { describe, expect, it } from "vitest";
import type { LabMetricKey, LabRow } from "@/data/labSchema";
import { categoriesInLab, isEligibleForLab, normalizeLabSearch, selectLab, yearsWithActivity, type LabFilters } from "./dataLab";

function makeRow(name: string, value: number | null, overrides: Partial<LabRow> = {}): LabRow {
  return {
    id: (name.charCodeAt(0) % 16).toString(16).repeat(16),
    name,
    nickname: null,
    weight_class: "Lightweight",
    last_fight_date: "2026-06-01",
    ufc_fights: 12,
    ufc_wins: 7,
    metrics: {
      slpm: value, acc: 0.5, sapm: value, sdef: 0.6,
      diff: value, td: value, tdacc: 0.4, tddef: 0.5, sub: 0.2, finish: 0.6,
    },
    ...overrides,
  };
}
const filters = (metric: LabMetricKey = "slpm", extra: Partial<LabFilters> = {}): LabFilters => ({
  query: "", weightClass: "", lastFightYear: "", minFights: 5,
  metric, ...extra,
});

describe("Data Lab — rankings descritivos", () => {
  it("ordena striking por maior, golpes absorvidos por menor, e não modifica a entrada", () => {
    const a = makeRow("Alex", 6);
    const b = makeRow("Bruno", 3);
    const rows = [a, b];
    expect(selectLab(rows, filters("slpm")).ranked.map((r) => r.name)).toEqual(["Alex", "Bruno"]);
    expect(selectLab(rows, filters("sapm")).ranked.map((r) => r.name)).toEqual(["Bruno", "Alex"]);
    expect(rows.map((r) => r.name)).toEqual(["Alex", "Bruno"]);
  });

  it("exclui estatística ausente e atleta com poucas lutas; null não equivale a zero", () => {
    const rows = [
      makeRow("Alex", null),
      makeRow("Bruno", 0),
      makeRow("Caio", 5, { ufc_fights: 1 }),
    ];
    const result = selectLab(rows, filters());
    expect(result.candidateCount).toBe(3);
    expect(result.eligibleCount).toBe(1);
    expect(result.excludedCount).toBe(2);
    expect(result.ranked[0]?.name).toBe("Bruno");
    expect(result.ranked[0]?.metrics.slpm).toBe(0);
  });

  it("exige ao menos três vitórias UFC para ranking de taxa de finish", () => {
    const rows = [
      makeRow("Alex", 4, { ufc_fights: 20, ufc_wins: 2, metrics: {
        ...makeRow("Alex", 4).metrics, finish: 1,
      } }),
      makeRow("Bruno", 3, { ufc_fights: 5, ufc_wins: 3 }),
    ];
    expect(isEligibleForLab(rows[0]!, "finish", 5)).toBe(false);
    expect(selectLab(rows, filters("finish")).ranked.map((r) => r.name)).toEqual(["Bruno"]);
  });

  it("busca nome e apelido sem acento; categoria e ano filtram atividade, não recalculam médias", () => {
    const rows = [
      makeRow("José Aldo", 4.2, { nickname: "The King", weight_class: "Featherweight", last_fight_date: "2024-09-11" }),
      makeRow("Álvaro Pereira", 6.5, { weight_class: "Middleweight", last_fight_date: "2026-01-01" }),
      makeRow("Claudia", 7, { weight_class: "Featherweight", last_fight_date: null }),
    ];
    expect(normalizeLabSearch("JOSÉ")).toBe("jose");
    expect(selectLab(rows, filters("slpm", { query: "king" })).ranked.map((r) => r.name)).toEqual(["José Aldo"]);
    const subset = selectLab(rows, filters("slpm", { weightClass: "Featherweight", lastFightYear: "2024" }));
    expect(subset.ranked.map((r) => r.name)).toEqual(["José Aldo"]);
    expect(subset.ranked[0]?.metrics.slpm).toBe(4.2);
    expect(yearsWithActivity(rows)).toEqual(["2026", "2024"]);
  });

  it("respeita mínimo de 10/20 lutas e desempata de forma estável por nome", () => {
    const rows = [
      makeRow("Zeca", 5, { ufc_fights: 12 }),
      makeRow("Alice", 5, { ufc_fights: 20 }),
      makeRow("Bruno", 5, { ufc_fights: 3 }),
    ];
    expect(selectLab(rows, filters("slpm", { minFights: 10 })).ranked.map((r) => r.name))
      .toEqual(["Alice", "Zeca"]);
    expect(selectLab(rows, filters("slpm", { minFights: 20 })).ranked.map((r) => r.name))
      .toEqual(["Alice"]);
  });

  it("preserva ordem editorial das categorias conhecidas", () => {
    const rows = [
      makeRow("Ana", 1, { weight_class: "Heavyweight" }),
      makeRow("Bea", 1, { weight_class: "Flyweight" }),
      makeRow("Cia", 1, { weight_class: "Lightweight" }),
    ];
    expect(categoriesInLab(rows)).toEqual(["Flyweight", "Lightweight", "Heavyweight"]);
  });
});

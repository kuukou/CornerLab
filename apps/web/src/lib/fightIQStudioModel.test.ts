import { describe, expect, it } from "vitest";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";
import { TECHNICAL_DOMAINS, technicalReading, technicalVisualSignal } from "./fightIQStudioModel";

describe("Fight IQ 3.0 — modelo descritivo", () => {
  it("usa apenas as categorias técnicas e não inclui probabilidades ou zonas de impacto", () => {
    expect(TECHNICAL_DOMAINS.map((d) => d.id)).toEqual(["striking", "defense", "takedowns", "submissions"]);
    expect(TECHNICAL_DOMAINS.every((d) => d.keys.length > 0)).toBe(true);
    const fights = Array.from({ length: 7 }, (_, i) => testFight(i + 1));
    const a = testProfile("Lutador A", fights);
    const b = { ...testProfile("Lutador B", fights), id: "bbbbbbbbbbbbbbbb" };
    for (const domain of TECHNICAL_DOMAINS) {
      const result = technicalReading(a, b, domain.id);
      expect(result.rows.length).toBeGreaterThan(0);
      expect(result.sample).toBe(7);
      expect(result).not.toHaveProperty("probability");
      expect(result).not.toHaveProperty("hitLocation");
    }
  });

  it("não elege líder quando um atleta tem menos de cinco lutas", () => {
    const a = testProfile("Lutador A", [testFight(1), testFight(2)]);
    const b = testProfile("Lutador B", Array.from({ length: 7 }, (_, i) => testFight(i + 1)));
    const result = technicalReading(a, b, "striking");
    expect(result.comparableSample).toBe(false);
    expect(result.leading).toBeNull();
    expect(result.rows.every((m) => m.leader === null)).toBe(true);
  });

  it("distingue golpes absorvidos (menos é melhor) e preserva dados ausentes", () => {
    const fights = Array.from({ length: 7 }, (_, i) => testFight(i + 1));
    const base = testProfile("Lutador A", fights);
    const a = { ...base, career: { ...base.career, sig_strikes_absorbed_per_min: 4, sig_strike_defense: null } };
    const b = { ...base, id: "bbbbbbbbbbbbbbbb", name: "Lutador B",
      career: { ...base.career, sig_strikes_absorbed_per_min: 3, sig_strike_defense: null } };
    const result = technicalReading(a, b, "defense");
    expect(result.rows.find((r) => r.key === "sapm")?.leader).toBe("b");
    expect(result.rows.find((r) => r.key === "sdef")).toMatchObject({ available: false, aValue: "—", bValue: "—", leader: null });
  });
  it("mostra dois lados com intensidade baseada na contagem de médias, sem porcentagem inventada", () => {
    const fights = Array.from({ length: 7 }, (_, i) => testFight(i + 1));
    const aBase = testProfile("Atleta A", fights);
    const bBase = testProfile("Atleta B", fights);
    const a = {
      ...aBase,
      career: { ...aBase.career, sig_strikes_landed_per_min: 3, sig_strike_accuracy: 0.60 },
      derived: { ...aBase.derived, striking_differential: 1.1 },
    };
    const b = {
      ...bBase,
      career: { ...bBase.career, sig_strikes_landed_per_min: 4, sig_strike_accuracy: 0.45 },
      derived: { ...bBase.derived, striking_differential: -0.2 },
    };
    const reading = technicalReading(a, b, "striking");
    expect(reading).toMatchObject({ compared: 3, aLead: 2, bLead: 1, leading: "a" });
    expect(technicalVisualSignal(reading)).toMatchObject({
      a: "strong", b: "soft", aFavorable: 2, bFavorable: 1, scope: "domain",
    });
    expect(technicalVisualSignal(reading, "slpm")).toMatchObject({
      a: "soft", b: "strong", scope: "metric", aFavorable: 0, bFavorable: 1,
    });
    expect(technicalVisualSignal(reading, "unknown")).toMatchObject({ a: "neutral", b: "neutral" });
  });

  it("deixa ambos neutros em empates, dados incompletos ou amostra pequena", () => {
    const fights = Array.from({ length: 7 }, (_, i) => testFight(i + 1));
    const a = testProfile("Atleta A", fights);
    const b = testProfile("Atleta B", fights);
    const tied = technicalReading(a, b, "striking");
    expect(technicalVisualSignal(tied)).toMatchObject({ a: "neutral", b: "neutral" });
    expect(technicalVisualSignal(tied, "acc")).toMatchObject({ a: "neutral", b: "neutral" });

    const few = technicalReading(testProfile("Atleta A", fights.slice(0, 2)), b, "striking");
    expect(technicalVisualSignal(few)).toMatchObject({ a: "neutral", b: "neutral" });
    expect(technicalVisualSignal(few, "slpm")).toMatchObject({ a: "neutral", b: "neutral" });

    const missing = technicalReading({
      ...a,
      career: { ...a.career, sig_strike_accuracy: null, sig_strikes_landed_per_min: null },
      derived: { ...a.derived, striking_differential: null },
    }, b, "striking");
    expect(missing.compared).toBe(0);
    expect(technicalVisualSignal(missing)).toMatchObject({ a: "neutral", b: "neutral" });
  });

});

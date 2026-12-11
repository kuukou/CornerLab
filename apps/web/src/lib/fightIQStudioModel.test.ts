import { describe, expect, it } from "vitest";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";
import { TECHNICAL_DOMAINS, technicalReading } from "./fightIQStudioModel";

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
});

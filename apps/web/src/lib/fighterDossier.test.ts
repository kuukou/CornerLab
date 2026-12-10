import { describe, expect, it } from "vitest";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";
import { fighterDossier } from "./fighterDossier";

describe("fighter dossier from verified UFC snapshot", () => {
  it("deduplicates, excludes future bouts and counts observed data, not estimates", () => {
    const first = testFight(1, { outcome: "win", method: "KO/TKO", sig_strikes: 45, sig_strikes_against: 20,
      opponent_id: "aaaaaaaaaaaaaaaa" });
    const second = testFight(2, { outcome: "loss", method: "DEC", sig_strikes: null,
      sig_strikes_against: 15 });
    const third = testFight(3, { outcome: "win", method: "SUB", sig_strikes: 12,
      sig_strikes_against: 8 });
    const upcoming = testFight(4, { outcome: "upcoming" });
    const report = fighterDossier(testProfile("Atleta", [first, second, third, first, upcoming]));
    expect(report.sample).toBe(3);
    expect(report.careerSample).toBe(3);
    expect(report.wins).toBe(2);
    expect(report.losses).toBe(1);
    expect(report.winFinishes).toBe(2);
    expect(report.strikeCoverage).toBe(2);
    expect(report.identifiableOpponents).toBe(1);
    expect(report.lastDate).toBe("2026-01-03");
  });

  it("does not invent evidence on empty history", () => {
    expect(fighterDossier(testProfile("Sem lutas", []) )).toMatchObject({
      sample: 0, careerSample: 0, wins: 0, winFinishes: 0, strikeCoverage: 0,
      identifiableOpponents: 0, lastDate: null,
    });
  });

  it("caps recent analysis at five even with extensive history", () => {
    const history = Array.from({ length: 10 }, (_, i) => testFight(i + 1));
    const report = fighterDossier(testProfile("Atleta", history));
    expect(report.sample).toBe(5);
    expect(report.careerSample).toBe(10);
    expect(report.lastDate).toBe("2026-01-10");
  });
});

import { describe, expect, it } from "vitest";
import { comparisonOpponentCandidates, comparisonOpponentRecords } from "./compareOpposition";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";

const B = "bbbbbbbbbbbbbbbb";
const C = "cccccccccccccccc";
const D = "dddddddddddddddd";
const E = "eeeeeeeeeeeeeeee";

describe("comparison opponent context", () => {
  it("caps opponent requests at three unique IDs with dates and no upcoming fights", () => {
    const p = testProfile("Atleta A", [
      testFight(1, { opponent_id: B, date: "2024-01-01" }),
      testFight(2, { opponent_id: C, date: "2025-01-01" }),
      testFight(3, { opponent_id: B, date: "2026-03-01" }),
      testFight(4, { opponent_id: D, date: "2026-04-01" }),
      testFight(5, { opponent_id: E, date: "2026-05-01" }),
      testFight(6, { opponent_id: "ffffffffffffffff", date: "2026-06-01", outcome: "upcoming" }),
      testFight(7, { opponent_id: null, date: "2026-07-01" }),
    ]);
    expect(comparisonOpponentCandidates(p).map((f) => f.opponent_id)).toEqual([E, D, B]);
    expect(p.fights).toHaveLength(7);
  });

  it("uses only prior UFC fights and does not leak same-day or later results", () => {
    const f = testFight(9, { opponent_id: B, date: "2025-06-01", opponent_name: "Atleta B" });
    const rival = testProfile("Atleta B", [
      testFight(1, { date: "2023-01-01", outcome: "win" }),
      testFight(2, { date: "2024-01-01", outcome: "loss" }),
      testFight(3, { date: "2025-06-01", outcome: "win" }),
      testFight(4, { date: "2025-07-01", outcome: "win" }),
    ]);
    const report = comparisonOpponentRecords([f], [{ status: "fulfilled", value: rival }]);
    expect(report.unavailable).toBe(0);
    expect(report.rows[0]).toMatchObject({ priorWins: 1, priorLosses: 1, priorTotal: 2 });
  });

  it("never guesses identity and distinguishes missing profiles from zero prior UFC bouts", () => {
    const f1 = testFight(1, { opponent_id: B, date: "2025-01-01" });
    const f2 = testFight(2, { opponent_id: C, date: "2025-01-01" });
    const f3 = testFight(3, { opponent_id: D, date: "2025-01-01" });
    const wrong = testProfile("Atleta B", []);
    const debutant = { ...testProfile("Atleta B", []), id: C };
    const report = comparisonOpponentRecords([f1, f2, f3], [
      { status: "fulfilled", value: { ...wrong, id: E } },
      { status: "fulfilled", value: debutant },
      { status: "rejected", reason: new Error("offline") },
    ]);
    expect(report.unavailable).toBe(2);
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0]?.priorTotal).toBe(0);
  });
});

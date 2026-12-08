import { describe, expect, it } from "vitest";
import { opponentBeforeFight, recentOpponents, summarizeFinishingRounds } from "./oppositionContext";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";

const A = "a".repeat(16);
const B = "b".repeat(16);
const C = "c".repeat(16);

describe("historical opposition context", () => {
  it("counts only KO/TKO/SUB with known round; decisions are not round finishes", () => {
    const f = [
      testFight(1, { outcome: "win", method: "KO/TKO", round: 1 }),
      testFight(2, { outcome: "loss", method: "SUB", round: 3 }),
      testFight(3, { outcome: "win", method: "U-DEC", round: 3 }),
      testFight(4, { outcome: "loss", method: "S-DEC", round: 5 }),
      testFight(5, { outcome: "nc", method: null, round: 2 }),
      testFight(6, { outcome: "win", method: "KO/TKO", round: null }),
      testFight(7, { outcome: "upcoming", method: null, round: null }),
      testFight(8, { outcome: "win", method: "Other", round: 2 }),
      testFight(1, { outcome: "win", method: "KO/TKO", round: 1 }),
    ];
    const x = summarizeFinishingRounds(f);
    expect(x.totalCompleted).toBe(8);
    expect(x.eligibleFinishes).toBe(2);
    expect(x.decisionWins).toBe(1);
    expect(x.decisionLosses).toBe(1);
    expect(x.unknownRound).toBe(1);
    expect(x.otherOutcomes).toBe(2);
    expect(x.finishes[0]).toMatchObject({ round: 1, wins: 1, losses: 0 });
    expect(x.finishes[2]).toMatchObject({ round: 3, wins: 0, losses: 1 });
    expect(x.finishes[4]?.wins).toBe(0);
  });

  it("filters unique recent opponents using exact ID and dated completed fight only", () => {
    const f = testProfile("Atleta A", [
      testFight(1, { opponent_id: B, opponent_name: "B", date: "2026-01-01" }),
      testFight(2, { opponent_id: C, opponent_name: "C", date: "2026-02-01" }),
      testFight(3, { opponent_id: B, opponent_name: "B again", date: "2026-03-01" }),
      testFight(4, { opponent_id: null, opponent_name: "Not verified", date: "2026-04-01" }),
      testFight(5, { opponent_id: A, opponent_name: "Self", date: "2026-05-01" }),
      testFight(6, { opponent_id: C, opponent_name: "Upcoming", date: "2026-06-01", outcome: "upcoming" }),
      testFight(7, { opponent_id: B, opponent_name: "Undated", date: null }),
    ]);
    expect(recentOpponents(f).map((x) => x.fight_id)).toEqual([
      testFight(3).fight_id, testFight(2).fight_id,
    ]);
  });

  it("uses opponent record strictly BEFORE the bout date; excludes same-day and later matches", () => {
    const againstB = testFight(10, {
      opponent_id: B, opponent_name: "Atleta B", date: "2025-06-01", outcome: "loss",
    });
    const rival = testProfile("Atleta B", [
      testFight(1, { date: "2023-03-01", outcome: "win" }),
      testFight(2, { date: "2024-03-01", outcome: "loss" }),
      testFight(3, { date: "2025-06-01", outcome: "win" }), // the meeting itself
      testFight(4, { date: "2025-12-01", outcome: "win" }), // look-ahead leakage
      testFight(5, { date: "2026-01-01", outcome: "upcoming" }),
      testFight(6, { date: null, outcome: "loss" }),
      testFight(2, { date: "2024-03-01", outcome: "loss" }), // duplicate ID
    ]);
    const record = opponentBeforeFight(againstB, rival);
    expect(record).toMatchObject({
      priorWins: 1, priorLosses: 1, priorDraws: 0, priorNoContests: 0, priorTotal: 2,
      outcome: "loss",
    });
  });

  it("does not infer record for a profile with a different ID or missing date", () => {
    const f = testFight(1, { date: "2025-03-01", opponent_id: C });
    const b = testProfile("Atleta B", [testFight(2)]);
    expect(opponentBeforeFight(f, b)).toBeNull();
    expect(opponentBeforeFight({ ...f, date: null, opponent_id: B }, b)).toBeNull();
    expect(opponentBeforeFight({ ...f, opponent_id: B, outcome: "upcoming" }, b)).toBeNull();
  });

  it("retains zero prior UFC fights as zero, not a claim about professional record", () => {
    const f = testFight(1, { date: "2025-03-01", opponent_id: B });
    const b = testProfile("Atleta B", [
      testFight(2, { date: "2025-03-01" }),
      testFight(3, { date: "2025-09-01" }),
    ]);
    expect(opponentBeforeFight(f, b)?.priorTotal).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { fighterEvolution, pointMetric, trendStatus } from "./fighterEvolution";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";

const round = (index: number, strikes: number | null, received: number | null) => ({
  round: index, sig_strikes: strikes, sig_strikes_against: received,
  sig_attempted: strikes === null ? null : strikes + 4,
  sig_attempted_against: received === null ? null : received + 4,
  takedowns: null, takedowns_against: null,
  takedowns_attempted: null, takedowns_attempted_against: null,
  knockdowns: null, knockdowns_against: null,
  submissions: null, submissions_against: null,
  control_seconds: null, control_seconds_against: null,
});

describe("Fighter evolution — verifiable historical trends", () => {
  it("uses exactly last 5 distinct completed dated fights, ordered oldest to newest", () => {
    const raw = [
      ...Array.from({ length: 10 }, (_, i) => testFight(i + 1)),
      testFight(11, { outcome: "upcoming" }),
      testFight(10, { sig_strikes: 999 }),
      testFight(12, { date: null }),
    ];
    const report = fighterEvolution(testProfile("Atleta A", raw));
    expect(report.historyCount).toBe(10);
    expect(report.recent.map((r) => r.opponent)).toEqual([
      "Adversário 6", "Adversário 7", "Adversário 8", "Adversário 9", "Adversário 10",
    ]);
    expect(report.recent.at(-1)?.strikes).toBe(100);
    expect(raw[0]?.opponent_name).toBe("Adversário 1");
    expect(report.outcomes.wins).toBe(5);
    expect(report.streak).toEqual({ result: "win", count: 10 });
  });

  it("counts win-loss-draw-NC correctly and stops a decisive streak at the first inconclusive result", () => {
    const p = testProfile("Atleta A", [
      testFight(1, { outcome: "win" }),
      testFight(2, { outcome: "win" }),
      testFight(3, { outcome: "nc" }),
      testFight(4, { outcome: "loss" }),
      testFight(5, { outcome: "loss" }),
      testFight(6, { outcome: "draw" }),
    ]);
    const r = fighterEvolution(p);
    expect(r.outcomes).toEqual({ wins: 1, losses: 2, draws: 1, nc: 1 });
    expect(r.streak).toBeNull();
    expect(fighterEvolution(testProfile("Atleta A", [testFight(1), testFight(2, { outcome: "loss" }),
      testFight(3, { outcome: "loss" })])).streak).toEqual({ result: "loss", count: 2 });
  });

  it("compares only the latest 5 vs preceding 5 with at least 3 observations per half", () => {
    const r = fighterEvolution(testProfile("Atleta A", Array.from({ length: 10 }, (_, i) =>
      testFight(i + 1, { sig_strikes: (i + 1) * 10, sig_strikes_against: 20 - i, sub_attempts: null }))));
    const striking = r.trends.find((x) => x.metric === "sig_strikes")!;
    expect(striking.latestMean).toBe(80);
    expect(striking.previousMean).toBe(30);
    expect(striking.delta).toBe(50);
    expect(striking.deltaPct).toBeCloseTo(166.666667);
    expect(trendStatus(striking)).toBe("up");
    expect(r.trends.find((x) => x.metric === "sub_attempts")).toBeUndefined();
    expect(r.trends.find((x) => x.metric === "sig_strikes_against")?.delta).toBe(-5);
  });

  it("does not silently convert missing measurements into zero", () => {
    const p = testProfile("Atleta A", Array.from({ length: 10 }, (_, i) =>
      testFight(i + 1, { takedowns: i >= 7 ? null : 0, sig_strikes: i < 3 ? null : 20 })));
    const r = fighterEvolution(p);
    expect(r.trends.some((t) => t.metric === "takedowns")).toBe(true);
    expect(r.trends.find((t) => t.metric === "takedowns")?.latestMean).toBe(0);
    expect(r.recent.at(-1)?.takedowns).toBeNull();
    expect(pointMetric(r.recent.at(-1)!, "takedowns")).toBeNull();
    const sparse = fighterEvolution(testProfile("Atleta A",
      Array.from({ length: 10 }, (_, i) => testFight(i + 1, { takedowns: i >= 6 ? null : i }))));
    expect(sparse.trends.some((t) => t.metric === "takedowns")).toBe(false);
  });

  it("round averages require complete contiguous rounds and two observed bouts", () => {
    const f = [
      testFight(1, { round: 3, rounds: [round(1, 12, 5), round(2, 18, 6), round(3, 20, 9)] }),
      testFight(2, { round: 3, rounds: [round(1, 14, 6), round(2, 22, 8), round(3, 24, 12)] }),
      testFight(3, { round: 3, rounds: [round(1, 50, 50)] }), // partial: reject
      testFight(4, { round: 2, rounds: [round(1, null, 2), round(2, 2, 2)] }), // nulls: no fake 0
      testFight(5, { round: 1, rounds: [round(1, 0, 0)] }),
    ];
    const r = fighterEvolution(testProfile("Atleta A", f));
    expect(r.rounds).toEqual([
      { round: 1, count: 3, meanStrikes: 26 / 3, meanAbsorbed: 11 / 3 },
      { round: 2, count: 3, meanStrikes: 14, meanAbsorbed: 16 / 3 },
      { round: 3, count: 2, meanStrikes: 22, meanAbsorbed: 10.5 },
    ]);
  });

  it("keeps the UI safe for no history, one bout and less than 10 fights", () => {
    const empty = fighterEvolution(testProfile("Atleta A", [testFight(1, { outcome: "upcoming" })]));
    expect(empty.recent).toEqual([]);
    expect(empty.streak).toBeNull();
    expect(empty.trends).toEqual([]);
    expect(empty.rounds).toEqual([]);
    const one = fighterEvolution(testProfile("Atleta A", [testFight(1)]));
    expect(one.recent).toHaveLength(1);
    expect(one.trends).toHaveLength(0);
  });
});

import { describe, expect, it } from "vitest";
import type { FighterProfile } from "@/data/schema";
import { FIGHT_IQ_CONTRAST_SLOPE, FIGHT_IQ_SCALE_REVISION, recentFormRate, scaleExperimentalAdvantage, simulateMatchup } from "./matchupSimulator";
import type { FightLine } from "@/data/schema";

const mk = (id: string, fights = 10, value = 1): FighterProfile => ({
  id,
  derived: { ufc_fights: fights },
  career: {
    sig_strikes_landed_per_min: 4.5 * value,
    sig_strikes_absorbed_per_min: 3.0 / value,
    sig_strike_accuracy: 0.45 * value,
    sig_strike_defense: 0.55 * value,
    takedowns_per_15: 2 * value,
    takedown_defense: 0.65 * value,
    submissions_per_15: 0.5 * value,
  },
} as FighterProfile);

describe("experimental simulator", () => {
  const a = mk("1111111111111111");
  const b = mk("2222222222222222");
  it("runs deterministically with reciprocal shares summing to 100", () => {
    const first = simulateMatchup(a, b)!;
    expect(first.a).toBe(50);
    expect(first.b).toBe(50);
    expect(first.a + first.b).toBe(100);
    expect(simulateMatchup(a, b)).toEqual(first);
  });
  it("reversing fighters reverses the result; stronger inputs produce non-fixed share", () => {
    const stronger = mk("3333333333333333", 15, 1.2);
    const result = simulateMatchup(stronger, b)!;
    const inverse = simulateMatchup(b, stronger)!;
    expect(result.a).toBeGreaterThan(50);
    expect(result.a).toBeLessThanOrEqual(70);
    expect(result.a).toBe(inverse.b);
    expect(result.b).toBe(inverse.a);
    expect(result.a + result.b).toBe(100);
  });
  it("refuses identical athletes, small sample and missing metrics", () => {
    expect(simulateMatchup(a, a)).toBeNull();
    expect(simulateMatchup(a, mk("4444444444444444", 4))).toBeNull();
    const sparse = mk("5555555555555555");
    sparse.career.submissions_per_15 = null;
    sparse.career.takedowns_per_15 = null;
    sparse.career.takedown_defense = null;
    expect(simulateMatchup(a, sparse)).toBeNull();
  });
});

const datedFights = (results: ("win" | "loss" | "draw" | "nc" | "upcoming")[]): FightLine[] =>
  results.map((outcome, index) => ({
    fight_id: (index + 1).toString(16).padStart(16, "0"),
    date: `2026-0${index + 1}-10`,
    outcome,
  } as FightLine));

describe("historically tested experimental index scale", () => {
  it("uses a frozen pre-2023 slope and does not move the 50/50 tie", () => {
    expect(FIGHT_IQ_SCALE_REVISION).toBe("pre2023-symmetric-v1");
    expect(FIGHT_IQ_CONTRAST_SLOPE).toBeCloseTo(2.408016);
    expect(scaleExperimentalAdvantage(.5)).toBeCloseTo(.5);
    expect(scaleExperimentalAdvantage(.55)).toBeGreaterThan(.55);
    expect(scaleExperimentalAdvantage(.45)).toBeLessThan(.45);
    expect(scaleExperimentalAdvantage(.55)).toBeLessThan(.7);
  });

  it("is exactly reciprocal before display rounding and stays in the safe band", () => {
    for (const p of [.3, .4, .44, .5, .51, .57, .6, .7]) {
      expect(scaleExperimentalAdvantage(p) + scaleExperimentalAdvantage(1 - p)).toBeCloseTo(1, 10);
    }
    expect(scaleExperimentalAdvantage(.01)).toBeCloseTo(.3);
    expect(scaleExperimentalAdvantage(.99)).toBeCloseTo(.7);
    expect(scaleExperimentalAdvantage(Number.NaN)).toBe(.5);
  });

  it("preserves fighter order independence for the adjusted score", () => {
    const stronger = mk("aaaaaaaaaaaaaaaa", 12, 1.35);
    const weaker = mk("bbbbbbbbbbbbbbbb", 10, .85);
    const first = simulateMatchup(stronger, weaker)!;
    const reverse = simulateMatchup(weaker, stronger)!;
    expect(first.a).toBeGreaterThan(50);
    expect(first.a).toBe(reverse.b);
    expect(first.b).toBe(reverse.a);
    expect(first.a + first.b).toBe(100);
    expect(first.a).toBeLessThanOrEqual(70);
  });
});

describe("Fight IQ 2.0 transparency and verified recency", () => {
  it("explains each career contribution and correctly prefers lower absorbed strikes", () => {
    const a = mk("aaaaaaaaaaaaaaaa");
    const b = mk("bbbbbbbbbbbbbbbb");
    b.career.sig_strikes_absorbed_per_min = 6;
    const result = simulateMatchup(a, b)!;
    const absorbed = result.signals.find((signal) => signal.key === "absorbed")!;
    expect(absorbed.leader).toBe("a");
    expect(absorbed.impact).toBeGreaterThan(0);
    expect(absorbed.aValue).not.toBe(absorbed.bValue);
    expect(result.recentIncluded).toBe(false);
    expect(result.signals).toHaveLength(7);
    expect(result.a).toBeGreaterThan(50);
  });

  it("adds the recent form only when both latest 5 dated bouts are decisive", () => {
    const a = { ...mk("aaaaaaaaaaaaaaaa"), fights: datedFights(["win", "win", "win", "win", "loss"]) };
    const b = { ...mk("bbbbbbbbbbbbbbbb"), fights: datedFights(["loss", "loss", "loss", "loss", "win"]) };
    const ab = simulateMatchup(a, b)!;
    const ba = simulateMatchup(b, a)!;
    expect(recentFormRate(a)).toEqual({ wins: 4, total: 5, rate: .8 });
    expect(ab.recentIncluded).toBe(true);
    expect(ab.signals.find((s) => s.key === "recent")).toMatchObject({
      aValue: "4/5", bValue: "1/5", leader: "a", kind: "recent", weight: .65,
    });
    expect(ab.a).toBeGreaterThan(50);
    expect(ab.a).toBe(ba.b);
    expect(ab.a + ab.b).toBe(100);
  });

  it("does not smuggle in unknown, upcoming, duplicate or undated fights", () => {
    const a = { ...mk("aaaaaaaaaaaaaaaa"), fights: datedFights(["win", "win", "loss", "draw", "loss"]) };
    const b = { ...mk("bbbbbbbbbbbbbbbb"), fights: datedFights(["win", "win", "win", "loss", "loss"]) };
    expect(recentFormRate(a)).toBeNull();
    expect(simulateMatchup(a, b)?.recentIncluded).toBe(false);
    const scheduled = { ...b, fights: [...b.fights, { ...b.fights[0]!, fight_id: "ffffffffffffffff", outcome: "upcoming" as const }] };
    expect(recentFormRate(scheduled)?.wins).toBe(3);
    const duplicated = { ...b, fights: b.fights.map((fight) => ({ ...fight, fight_id: "1111111111111111" })) };
    expect(recentFormRate(duplicated)).toBeNull();
    const undated = { ...b, fights: b.fights.map((fight) => ({ ...fight, date: null })) };
    expect(recentFormRate(undated)).toBeNull();
  });

  it("keeps the score independent from order and leaves null metrics missing", () => {
    const a = mk("aaaaaaaaaaaaaaaa", 10, 1.3);
    const b = mk("bbbbbbbbbbbbbbbb", 10, .9);
    const ab = simulateMatchup(a, b)!;
    const ba = simulateMatchup(b, a)!;
    expect(ab.signals).toHaveLength(7);
    expect(ab.a).toBe(ba.b);
    expect(ab.a + ab.b).toBe(100);
    expect(ab.a).toBeLessThanOrEqual(70);
    b.career.submissions_per_15 = null;
    const lessData = simulateMatchup(a, b)!;
    expect(lessData.signals.some((signal) => signal.key === "submissions")).toBe(false);
    expect(lessData.metrics).toHaveLength(6);
  });
});

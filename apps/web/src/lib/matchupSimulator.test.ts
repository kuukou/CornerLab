import { describe, expect, it } from "vitest";
import type { FighterProfile } from "@/data/schema";
import { simulateMatchup } from "./matchupSimulator";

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

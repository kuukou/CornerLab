import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { FighterProfile } from "@/data/schema";
import { api } from "@/data/api";
import { HeroChanceButton } from "./ChanceButton";

const mk = (id: string, name: string) => ({
  id,
  name,
  derived: { ufc_fights: 12 },
  career: {
    sig_strikes_landed_per_min: 4.2, sig_strikes_absorbed_per_min: 3.2,
    sig_strike_accuracy: 0.49, sig_strike_defense: 0.59,
    takedowns_per_15: 1.8, takedown_defense: 0.66,
    submissions_per_15: 0.5,
  },
} as FighterProfile);

describe("single-click home simulation", () => {
  it("only requests profiles after the click and calculates immediately when available", async () => {
    const a = mk("1111111111111111", "Charles");
    const b = mk("2222222222222222", "Diego");
    const spy = vi.spyOn(api, "fighter").mockImplementation(async (id) => id === a.id ? a : b);
    try {
      render(<HeroChanceButton aId={a.id} bId={b.id} />);
      expect(spy).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Analisar confronto" }));
      expect(spy).toHaveBeenCalledTimes(2);
      expect(await screen.findAllByText("50.0%")).toHaveLength(2);
      expect(screen.queryByRole("button", { name: "Analisar confronto" })).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });
});

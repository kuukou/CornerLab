import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { FighterProfile } from "@/data/schema";
import { buildPremiumMetrics, PremiumComparison } from "./PremiumComparison";

function fighter(id: string, name: string, scale: number): FighterProfile {
  return {
    id, name, derived: { ufc_fights: 18, finish_rate: .5, striking_differential: scale },
    career: {
      sig_strikes_landed_per_min: 4 * scale,
      sig_strikes_absorbed_per_min: 3 / scale,
      sig_strike_accuracy: .45 * scale,
      sig_strike_defense: .62,
      takedowns_per_15: 2 * scale,
      takedown_accuracy: .4,
      takedown_defense: .7,
      submissions_per_15: .8 * scale,
    },
  } as FighterProfile;
}

afterEach(cleanup);

describe("premium head-to-head metrics", () => {
  const a = fighter("1111111111111111", "Charles", 1.25);
  const b = fighter("2222222222222222", "Diego", 1);
  it("shows only the published metrics and highlights lower absorption as better", () => {
    const rows = buildPremiumMetrics(a, b, "striking");
    expect(rows.map((row) => row.key)).toEqual(["slpm", "sapm", "acc", "sdef"]);
    expect(rows.find((r) => r.key === "slpm")?.leader).toBe("a");
    expect(rows.find((r) => r.key === "sapm")?.leader).toBe("a");
    expect(rows.find((r) => r.key === "sapm")?.higherIsBetter).toBe(false);
    expect(rows.find((r) => r.key === "sdef")?.leader).toBeNull();
    expect(rows.find((r) => r.key === "slpm")?.aWidth).toBe(100);
    expect(rows.find((r) => r.key === "slpm")?.bWidth).toBeLessThan(100);
  });
  it("does not invent a zero, bar or advantage if a metric is missing", () => {
    const missing = fighter("3333333333333333", "Sem dados", 1);
    missing.career.takedown_accuracy = null;
    const rows = buildPremiumMetrics(a, missing, "wrestling");
    const accuracy = rows.find((row) => row.key === "tdacc")!;
    expect(accuracy.available).toBe(false);
    expect(accuracy.aText).toBe("40%");
    expect(accuracy.bText).toBe("—");
    expect(accuracy.a).toBe(0.4);
    expect(accuracy.b).toBeNull();
    expect(accuracy.leader).toBeNull();
    expect(accuracy.aWidth).toBe(0);
  });
  it("keeps each known value visible when the other fighter has no valid observation", () => {
    const incomplete = fighter("4444444444444444", "Sem defesa", 1);
    incomplete.career.sig_strike_defense = null;
    render(<PremiumComparison a={a} b={incomplete} />);
    expect(screen.getByText("3/4")).toBeInTheDocument();
    expect(screen.getByText("Comparação indisponível")).toBeInTheDocument();
    expect(screen.getByText("62%")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("keeps each category accessible and changes displayed metrics on click", () => {
    render(<PremiumComparison a={a} b={b} />);
    expect(screen.getByRole("heading", { name: "Raio-X do confronto" })).toBeTruthy();
    expect(screen.getByText("Golpes conectados / min")).toBeTruthy();
    expect(screen.getByText("Menor valor é melhor")).toBeInTheDocument();
    expect(screen.getByText("4/4")).toBeInTheDocument();
    const explanation = screen.getAllByText("Como interpretar esta métrica")[0];
    expect(explanation?.closest("details")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Wrestling" }));
    expect(screen.getByRole("button", { name: "Wrestling" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Quedas / 15 min")).toBeTruthy();
    expect(screen.queryByText("Golpes conectados / min")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Finalizações" }));
    expect(screen.getByText("Finalizações tentadas / 15 min")).toBeTruthy();
  });
});

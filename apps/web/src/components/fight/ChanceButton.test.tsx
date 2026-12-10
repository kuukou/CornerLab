import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { FighterProfile } from "@/data/schema";
import { ChanceButton } from "./ChanceButton";

const makeFighter = (id: string, name: string): FighterProfile => ({
  id,
  name,
  derived: { ufc_fights: 12 },
  career: {
    sig_strikes_landed_per_min: 4.2,
    sig_strikes_absorbed_per_min: 3.2,
    sig_strike_accuracy: 0.49,
    sig_strike_defense: 0.59,
    takedowns_per_15: 1.8,
    takedown_defense: 0.66,
    submissions_per_15: 0.5,
  },
} as FighterProfile);

describe("button to simulate chances", () => {
  it("does not show any fabricated percentage until the visitor actually clicks", () => {
    render(<ChanceButton a={makeFighter("1111111111111111", "Charles")} b={makeFighter("2222222222222222", "Diego")} />);
    expect(screen.getByRole("button", { name: "Analisar confronto" })).toBeTruthy();
    expect(screen.queryByText("50.0%")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Analisar confronto" }));
    expect(screen.getAllByText("50.0%")).toHaveLength(2);
    expect(screen.getByText(/não a chance real de vitória/i)).toBeTruthy();
    expect(screen.getByText("O que mais pesou?")).toBeTruthy();
    expect(screen.getByText("7/7 métricas de carreira")).toBeTruthy();
    expect(screen.getByText("12 lutas UFC")).toBeTruthy();
    expect(screen.getByText("Equilíbrio nos indicadores disponíveis")).toBeTruthy();
    expect(screen.getByText(/A escala foi ajustada usando lutas antigas/)).toBeTruthy();
    expect(screen.getAllByText(/Golpes conectados\/min/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("Ver todos os indicadores e pesos"));
    expect(screen.getByText(/peso 1,2/)).toBeTruthy();
    expect(screen.getByText(/O histórico recente ficou fora do cálculo/)).toBeTruthy();
  });
});

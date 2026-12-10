import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { FighterEvolutionStudio } from "./FighterEvolutionStudio";
import { FighterEvolutionCompare } from "./FighterEvolutionCompare";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";

afterEach(() => cleanup());

vi.mock("@/components/charts/EChart", () => ({
  EChart: ({ label }: { label: string }) => <div role="img" aria-label={label} />,
  baseAxis: () => ({}),
  baseTooltip: () => ({}),
}));

describe("Evolution Studio interactions", () => {
  const full = testProfile("Atleta A", Array.from({ length: 10 }, (_, i) =>
    testFight(i + 1, { sig_strikes: 10 * (i + 1), takedowns: i + 1 })));

  it("has a real, accessible metric switcher and displays observed fight values", () => {
    render(<MemoryRouter><FighterEvolutionStudio fighter={full} /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Evolução do atleta" })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Evolução de golpes conectados/i })).toBeTruthy();
    const button = screen.getByRole("button", { name: "Quedas" });
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("img", { name: /Evolução de quedas conectadas/i })).toBeTruthy();
    expect(screen.getByRole("table", { name: /Quedas conectadas por luta/i })).toBeTruthy();
    expect(screen.getByText("Ritmo recente × anterior")).toBeTruthy();
  });

  it("shows a genuine empty state rather than making up stats", () => {
    render(<MemoryRouter><FighterEvolutionStudio fighter={testProfile("Atleta A", [
      testFight(1, { outcome: "upcoming" }),
    ])} /></MemoryRouter>);
    expect(screen.getByText("Sem lutas recentes verificáveis")).toBeTruthy();
    expect(screen.queryByRole("img", { name: /Evolução de golpes/i })).toBeNull();
  });

  it("states the sample when a statistic is missing and leaves zero values visible", () => {
    const p = testProfile("Atleta A", [
      testFight(1, { sig_strikes: null, takedowns: 0 }),
      testFight(2, { sig_strikes: null, takedowns: 0 }),
      testFight(3, { sig_strikes: null, takedowns: 0 }),
    ]);
    render(<MemoryRouter><FighterEvolutionStudio fighter={p} /></MemoryRouter>);
    expect(screen.getByText(/Ainda não há duas lutas com dados de golpes conectados/i)).toBeTruthy();
    const button = screen.getByRole("button", { name: "Quedas" });
    fireEvent.click(button);
    expect(screen.getByRole("img", { name: /Evolução de quedas conectadas/i })).toBeTruthy();
  });

  it("shows two independent, navigable summaries on the comparison page", () => {
    const other = testProfile("Atleta B", [
      testFight(1, { outcome: "loss" }),
      testFight(2, { outcome: "loss" }),
    ]);
    render(<MemoryRouter><FighterEvolutionCompare a={full} b={other} /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Momento dos atletas" })).toBeTruthy();
    const links = screen.getAllByRole("link", { name: "Ver evolução completa" });
    expect(links).toHaveLength(2);
    expect(links[0]?.getAttribute("href")).toBe("/lutadores/aaaaaaaaaaaaaaaa#evolucao");
    expect(links[1]?.getAttribute("href")).toBe("/lutadores/bbbbbbbbbbbbbbbb#evolucao");
  });
});

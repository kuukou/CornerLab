import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";
import { FightIQStudio } from "./FightIQStudio";

vi.mock("@/components/fighter/FighterNickname", () => ({
  FighterNickname: ({ nickname }: { nickname?: string | null }) =>
    nickname ? <span>{nickname}</span> : null,
}));
afterEach(cleanup);

const fights = Array.from({ length: 7 }, (_, i) => testFight(i + 1));
const left = testProfile("Atleta A", fights, {
  nickname: "Alpha",
  career: {
    sig_strikes_landed_per_min: 3,
    sig_strike_accuracy: 0.60,
    sig_strikes_absorbed_per_min: 2.5,
    sig_strike_defense: 0.55,
    takedowns_per_15: 1.5,
    takedown_accuracy: 0.45,
    takedown_defense: 0.65,
    submissions_per_15: 0.4,
  },
  derived: { ...testProfile("Atleta A", fights).derived, striking_differential: 1.1 },
});
const right = testProfile("Atleta B", fights, {
  nickname: "Beta",
  career: {
    sig_strikes_landed_per_min: 4,
    sig_strike_accuracy: 0.45,
    sig_strikes_absorbed_per_min: 3.8,
    sig_strike_defense: 0.58,
    takedowns_per_15: 2.2,
    takedown_accuracy: 0.40,
    takedown_defense: 0.72,
    submissions_per_15: 0.3,
  },
  derived: { ...testProfile("Atleta B", fights).derived, striking_differential: -0.2 },
});
const mount = (a = left, b = right) => render(
  <MemoryRouter><FightIQStudio a={a} b={b} /></MemoryRouter>,
);

describe("Fight IQ — dois mapas por confronto", () => {
  it("identifica atleta, corner, apelido e mapa em ambos os lados", () => {
    mount();
    const maps = screen.getAllByRole("img", { name: /Silhueta humana ilustrativa de/ });
    expect(maps).toHaveLength(2);
    expect(maps[0]).toHaveAccessibleName(/Atleta A, corner vermelho/);
    expect(maps[1]).toHaveAccessibleName(/Atleta B, corner azul/);
    expect(maps[0]).toHaveAttribute("data-side", "a");
    expect(maps[1]).toHaveAttribute("data-side", "b");
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Atleta A" })[0]).toHaveAttribute("href", "/lutadores/aaaaaaaaaaaaaaaa");
    expect(screen.getAllByRole("link", { name: "Atleta B" })[0]).toHaveAttribute("href", "/lutadores/bbbbbbbbbbbbbbbb");
  });

  it("liga o destaque às médias e permite alternar entre métrica e área", () => {
    mount();
    const a = screen.getByRole("img", { name: /Atleta A, corner vermelho/ });
    const b = screen.getByRole("img", { name: /Atleta B, corner azul/ });
    expect(a).toHaveAttribute("data-strength", "strong");
    expect(b).toHaveAttribute("data-strength", "soft");
    expect(screen.getByTestId("domain-count-a")).toHaveTextContent("2 médias favoráveis");
    expect(screen.getByTestId("domain-count-b")).toHaveTextContent("1 médias favoráveis");

    fireEvent.click(screen.getByRole("button", { name: /Explorar métrica: Golpes conectados/ }));
    expect(a).toHaveAttribute("data-strength", "soft");
    expect(b).toHaveAttribute("data-strength", "strong");
    expect(screen.getByText(/Melhor média nesta métrica: Atleta B/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Visão geral" }));
    expect(a).toHaveAttribute("data-strength", "strong");
    expect(b).toHaveAttribute("data-strength", "soft");

    fireEvent.click(screen.getByRole("tab", { name: /Quedas/ }));
    expect(screen.getByRole("tab", { name: /Quedas/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("button", { name: "Visão geral" })).not.toBeInTheDocument();
    expect(a).toHaveAccessibleName(/quedas/);
    expect(b).toHaveAccessibleName(/quedas/);
  });

  it("não cria falsa vantagem quando não há amostra ou dados", () => {
    const small = testProfile("Atleta A", fights.slice(0, 2));
    mount(small, right);
    expect(screen.getByRole("img", { name: /Atleta A/ })).toHaveAttribute("data-strength", "neutral");
    expect(screen.getByRole("img", { name: /Atleta B/ })).toHaveAttribute("data-strength", "neutral");
    expect(screen.getByText(/Pelo menos um atleta tem menos de cinco lutas UFC/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Explorar métrica: Golpes conectados/ }));
    expect(screen.getByRole("img", { name: /Atleta B/ })).toHaveAttribute("data-strength", "neutral");
  });

  it("mantém ids de painéis e gradientes únicos mesmo com duas análises", () => {
    render(<MemoryRouter><FightIQStudio a={left} b={right} /><FightIQStudio a={right} b={left} /></MemoryRouter>);
    const ids = Array.from(document.querySelectorAll("linearGradient")).map((el) => el.id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    const panels = screen.getAllByRole("tabpanel");
    expect(panels).toHaveLength(2);
    expect(new Set(panels.map((p) => p.id)).size).toBe(2);
  });
});

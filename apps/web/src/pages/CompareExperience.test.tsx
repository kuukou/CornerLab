import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { ComparePage } from "./ComparePage";

const fighters = [
  {
    id: "aaaaaaaaaaaaaaaa", name: "Atleta Alfa", record: { wins: 10, losses: 2, draws: 0, no_contests: 0 },
    weight_class: "Lightweight", derived: { recent_form: [], ufc_fights: 12 },
    fights: [], career: {},
  },
  {
    id: "bbbbbbbbbbbbbbbb", name: "Atleta Beta", record: { wins: 9, losses: 3, draws: 0, no_contests: 0 },
    weight_class: "Lightweight", derived: { recent_form: [], ufc_fights: 12 },
    fights: [], career: {},
  },
];
vi.mock("@/data/useData", () => ({
  useData: (_loader: unknown, key: string) =>
    key === "fighters" ? { status: "ready", data: fighters } : { status: "ready", data: fighters },
}));
vi.mock("@/components/fight/ChanceButton", () => ({ ChanceButton: () => <div>Índice calculado sob demanda</div> }));
vi.mock("@/components/fight/FightIntelligence", () => ({ FightIntelligence: () => <div>Resumo Fight Intelligence</div> }));
vi.mock("@/components/fight/PremiumComparison", () => ({ PremiumComparison: () => <div>Métricas do Raio-X</div> }));
vi.mock("@/components/fighter/FighterEvolutionCompare", () => ({ FighterEvolutionCompare: () => <div>Evolução comparada</div> }));
vi.mock("@/components/fight/CompareOpposition", () => ({ CompareOpposition: () => <div>Contexto de oposição</div> }));
vi.mock("@/components/tape/MatchupTape", () => ({ MatchupTape: () => <div>Medidas dos atletas</div> }));

afterEach(cleanup);

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="route">{location.pathname + location.search}</output>;
}

describe("Fight IQ focused comparison", () => {
  it("shows a single compact prompt before selection instead of two competing empty cards", () => {
    render(<MemoryRouter initialEntries={["/comparar"]}><ComparePage /></MemoryRouter>);
    expect(screen.getByText("Escolha dois atletas para comparar")).toBeInTheDocument();
    expect(screen.getByText("A análise aparece quando os dois lutadores estiverem selecionados.")).toBeInTheDocument();
    expect(screen.queryByText("Selecione dois lutadores")).not.toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
  });

  it("opens shared Raio-X and Evolução deep links and preserves both fighter IDs when switching tabs", () => {
    render(<MemoryRouter initialEntries={["/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb&visao=numbers"]}>
      <LocationProbe />
      <ComparePage />
    </MemoryRouter>);
    expect(screen.getByRole("tab", { name: /Raio-X completo/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Métricas do Raio-X")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Evolução/i }));
    expect(screen.getByTestId("route").textContent).toBe("/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb&visao=trajectory");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Evolução comparada");
    fireEvent.click(screen.getByRole("tab", { name: /Panorama/i }));
    expect(screen.getByTestId("route").textContent).toBe("/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb");
  });

  it("opens a partially selected comparison ready for the second fighter", () => {
    render(<MemoryRouter initialEntries={["/comparar?a=aaaaaaaaaaaaaaaa"]}><ComparePage /></MemoryRouter>);
    expect(screen.getByText("Selecione o outro atleta")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Lutador A/i })).toHaveValue("Atleta Alfa");
    expect(screen.getByRole("combobox", { name: /Lutador B/i })).toHaveValue("");
  });
  it("opens the full match without a hidden link and reveals one analytical view at a time", () => {
    render(<MemoryRouter initialEntries={["/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb"]}><ComparePage /></MemoryRouter>);
    const panorama = screen.getByRole("tab", { name: /Panorama/i });
    const numbers = screen.getByRole("tab", { name: /Raio-X completo/i });
    const evolution = screen.getByRole("tab", { name: /Evolução/i });
    expect(panorama).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Resumo Fight Intelligence")).toBeInTheDocument();
    expect(screen.queryByText("Métricas do Raio-X")).not.toBeInTheDocument();
    fireEvent.click(numbers);
    expect(numbers).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Métricas do Raio-X")).toBeInTheDocument();
    expect(screen.queryByText("Resumo Fight Intelligence")).not.toBeInTheDocument();
    fireEvent.click(evolution);
    expect(screen.getByText("Evolução comparada")).toBeInTheDocument();
    expect(screen.queryByText("Métricas do Raio-X")).not.toBeInTheDocument();
  });
});

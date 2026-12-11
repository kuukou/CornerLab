import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";
import { FighterPage } from "./FighterPage";

const history = testFight(1, { opponent_name: "Rival datado" });
const future = testFight(2, { outcome: "upcoming", opponent_name: "Rival agendado" });
const fighter = testProfile("Charles Oliveira", [history, future], { id: "aaaaaaaaaaaaaaaa" });
vi.mock("@/data/useData", () => ({ useData: () => ({ status: "ready", data: fighter }) }));
vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: () => <span aria-hidden="true">Retrato</span>,
}));
vi.mock("@/components/fighter/WatchButton", () => ({
  WatchButton: () => <button type="button">Acompanhar</button>,
}));
vi.mock("@/components/fighter/FighterDossier", () => ({
  FighterDossier: () => <div>Dossiê compacto</div>,
}));
vi.mock("@/components/fighter/FighterEvolutionStudio", () => ({
  FighterEvolutionStudio: () => <div>Evolução temporal</div>,
}));
vi.mock("@/components/fighter/RoundBreakdown", () => ({
  RoundBreakdown: () => <div>Round por round</div>,
}));
vi.mock("@/components/fighter/OppositionContext", () => ({
  OppositionContext: () => <div>Contexto dos rivais</div>,
}));
afterEach(cleanup);

function open(url = "/lutadores/aaaaaaaaaaaaaaaa") {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes><Route path="/lutadores/:id" element={<FighterPage />} /></Routes>
    </MemoryRouter>,
  );
}

describe("focused athlete profile", () => {
  it("exposes one-tap comparison from an athlete dossier without changing the followed state", () => {
    open();
    const compare = screen.getByRole("link", { name: "Comparar Charles Oliveira com outro lutador" });
    expect(compare).toHaveAttribute("href", "/comparar?a=aaaaaaaaaaaaaaaa");
    expect(compare).toHaveClass("min-h-11");
    expect(screen.getByRole("button", { name: "Acompanhar" })).toBeInTheDocument();
    const active = screen.getByRole("tab", { name: "Panorama" });
    expect(active).toHaveClass("bg-raised");
    expect(active).not.toHaveClass("text-on-accent");
  });
  it("opens compact overview and switches views without scrolling to an anchor", () => {
    open();
    const panel = screen.getByRole("tabpanel");
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(within(panel).getByText("Dossiê compacto")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Evolução/i }));
    expect(screen.getByRole("tab", { name: /Evolução/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Evolução temporal");
    expect(screen.queryByText("Dossiê compacto")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Por round/i }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Round por round");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Contexto dos rivais");
  });

  it("restores direct links to legacy historical sections", () => {
    open("/lutadores/aaaaaaaaaaaaaaaa#historico");
    expect(screen.getByRole("tab", { name: /Histórico/i })).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByRole("heading", { name: "Histórico no UFC" })).toBeInTheDocument();
    expect(within(panel).getAllByText("Rival datado").length).toBeGreaterThan(0);
    expect(within(panel).queryByText("Rival agendado")).not.toBeInTheDocument();
  });

  it("supports the arrow keys in profile tab navigation", () => {
    open();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Panorama" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: /Evolução/i })).toHaveAttribute("aria-selected", "true");
  });
});

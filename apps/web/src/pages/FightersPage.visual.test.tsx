import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { FightersPage } from "./FightersPage";

const fighters = [
  {
    id: "aaaaaaaaaaaaaaaa", name: "Charles Oliveira", nickname: "Do Bronx",
    record: { wins: 35, losses: 11, draws: 0, no_contests: 1 },
    weight_class: "Lightweight", last_fight_date: "2026-11-01",
    height_cm: 178, reach_cm: 188, stance: "Orthodox",
    date_of_birth: "1989-10-17",
  },
  {
    id: "bbbbbbbbbbbbbbbb", name: "José Aldo", nickname: null,
    record: { wins: 31, losses: 8, draws: 0, no_contests: 0 },
    weight_class: "Featherweight", last_fight_date: "2025-05-01",
    height_cm: 170, reach_cm: 178, stance: "Orthodox",
    date_of_birth: "1986-09-09",
  },
];

vi.mock("@/data/useData", () => ({
  useData: () => ({ status: "ready", data: fighters }),
}));
vi.mock("@/components/fighter/WatchButton", () => ({
  WatchButton: () => <button type="button">Acompanhar</button>,
}));
vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: () => <span aria-hidden="true">Foto</span>,
}));
afterEach(cleanup);

describe("Fighters directory responsive presentation", () => {
  it("renders directly navigable mobile cards without removing desktop table", () => {
    render(<MemoryRouter><FightersPage /></MemoryRouter>);
    const cards = screen.getByRole("list", { name: "Lutadores encontrados" });
    expect(cards.className).toContain("lg:hidden");
    expect(within(cards).getByRole("link", { name: "Charles Oliveira" }))
      .toHaveAttribute("href", "/lutadores/aaaaaaaaaaaaaaaa");
    expect(within(cards).getByText("188 cm")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("2 atletas encontrados");
  });
});

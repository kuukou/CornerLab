import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { FighterSummary } from "@/data/schema";
import { FavoriteMatchupBuilder } from "./FavoriteMatchupBuilder";

const athlete = (id: string, name: string): FighterSummary => ({
  id, name, nickname: null,
  record: { wins: 3, losses: 1, draws: 0, no_contests: 0 },
  record_scope: "ufc", last_fight_date: null,
  weight_class: "Lightweight", height_cm: null, reach_cm: null,
  stance: null, date_of_birth: null,
});
const roster = [
  athlete("aaaaaaaaaaaaaaaa", "Atleta A"),
  athlete("bbbbbbbbbbbbbbbb", "Atleta B"),
  athlete("cccccccccccccccc", "Atleta C"),
];
afterEach(cleanup);

describe("personal favorite comparison builder", () => {
  it("uses real fighter IDs and updates the route locally", () => {
    render(<MemoryRouter><FavoriteMatchupBuilder fighters={roster} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Abrir Fight IQ/ }))
      .toHaveAttribute("href", "/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb");
    const first = screen.getByRole("combobox", { name: "Lutador A" });
    fireEvent.change(first, { target: { value: "cccccccccccccccc" } });
    expect(screen.getByRole("link", { name: /Abrir Fight IQ/ }))
      .toHaveAttribute("href", "/comparar?a=cccccccccccccccc&b=bbbbbbbbbbbbbbbb");
    expect(screen.getByText(/não um confronto oficialmente anunciado/i)).toBeInTheDocument();
  });
  it("shows no empty composer with fewer than two favorites", () => {
    render(<MemoryRouter><FavoriteMatchupBuilder fighters={roster.slice(0, 1)} /></MemoryRouter>);
    expect(screen.queryByRole("link", { name: /Abrir Fight IQ/ })).not.toBeInTheDocument();
  });
});

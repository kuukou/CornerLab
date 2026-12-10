import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { FightEvent, FighterProfile } from "@/data/schema";
import { api } from "@/data/api";
import { EventFightStudio } from "./EventFightStudio";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const id = (digit: string) => digit.repeat(16);
const event: FightEvent = {
  id: id("a"),
  name: "UFC Test",
  date: "2026-12-12",
  status: "upcoming",
  location: "Arena",
  provenance: { source_id: "wikipedia", source_url: null, collected_at: "2026-12-10", content_sha256: null },
  bouts: [
    {
      id: id("1"), order: 0, title_fight: true, weight_class: "Lightweight",
      a_id: id("2"), a_name: "Charles Oliveira",
      b_id: id("3"), b_name: "Arman Tsarukyan",
      result: null, segment: "Main card", note: null, sources: [],
    },
    {
      id: id("4"), order: 1, title_fight: false, weight_class: "Welterweight",
      a_id: id("5"), a_name: "Fighter Five",
      b_id: id("6"), b_name: "Fighter Six",
      result: null, segment: "Preliminaries", note: null, sources: [],
    },
  ],
};
const profile = (name: string): FighterProfile => ({
  name,
  career: {
    sig_strikes_landed_per_min: 4.2, sig_strike_defense: 0.61,
    takedowns_per_15: 2.1,
  },
} as FighterProfile);

describe("Event Fight Studio", () => {
  it("opens on the main event and changes the selected fight without a scroll anchor", async () => {
    const spy = vi.spyOn(api, "fighter").mockImplementation(async (fighterId) => profile(fighterId));
    try {
      render(<MemoryRouter initialEntries={["/eventos/" + event.id]}><EventFightStudio event={event} /></MemoryRouter>);
      const first = screen.getByRole("button", { name: /Luta principal.*Charles Oliveira.*Arman Tsarukyan/i });
      const second = screen.getByRole("button", { name: /Co-main event.*Fighter Five.*Fighter Six/i });
      expect(first).toHaveAttribute("aria-current", "true");
      expect(screen.getByRole("link", { name: /Abrir dossiê completo/i })).toHaveAttribute("href", "/comparar?a=" + id("2") + "&b=" + id("3"));
      fireEvent.click(second);
      expect(second).toHaveAttribute("aria-current", "true");
      expect(first).not.toHaveAttribute("aria-current");
      expect(screen.getByRole("link", { name: /Abrir dossiê completo/i })).toHaveAttribute("href", "/comparar?a=" + id("5") + "&b=" + id("6"));
      expect(screen.queryByText("Ver análise")).not.toBeInTheDocument();
      expect(await screen.findAllByText("4,2")).toHaveLength(2);
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it("opens the requested matchup from a shareable direct link", () => {
    vi.spyOn(api, "fighter").mockImplementation(async (fighterId) => profile(fighterId));
    render(<MemoryRouter initialEntries={["/eventos/" + event.id + "?luta=" + id("4")]}>
      <EventFightStudio event={event} />
    </MemoryRouter>);
    const second = screen.getByRole("button", { name: /Co-main event.*Fighter Five.*Fighter Six/i });
    expect(second).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: /Abrir dossiê completo/i })).toHaveAttribute("href", "/comparar?a=" + id("5") + "&b=" + id("6"));
  });
});

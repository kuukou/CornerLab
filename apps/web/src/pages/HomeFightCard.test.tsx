import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { FightEvent, Bout } from "@/data/schema";
import { EventCard } from "./HomePage";

vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: ({ name }: { name: string }) => <span role="img" aria-label={`Foto de ${name}`} />,
}));
vi.mock("@/components/fighter/FighterNickname", () => ({
  FighterIdentity: ({ name }: { name: string }) => <span>{name}</span>,
  FighterNickname: () => null,
}));

const bouts: Bout[] = Array.from({ length: 5 }, (_, i) => ({
  id: `bout-${i}`, order: i,
  a_id: i === 4 ? null : `fighter-${i}-a`,
  b_id: i === 4 ? null : `fighter-${i}-b`,
  a_name: `Atleta ${i}A`,
  b_name: `Atleta ${i}B`,
  weight_class: "Lightweight", segment: "Main Card",
  title_fight: false, result: null, note: null, sources: [],
}));

const event: FightEvent = {
  id: "event-123", name: "UFC Teste",
  date: "2026-12-01", status: "completed",
  location: "Las Vegas",
  provenance: { source_id: "fixture", source_url: null, collected_at: "2026-12-01T00:00:00Z", content_sha256: null },
  bouts,
};

afterEach(cleanup);

describe("Análise de confronto em todas as lutas da home", () => {
  it("preserva três destaques e oferece ações nas demais lutas", () => {
    render(<MemoryRouter><EventCard event={event} /></MemoryRouter>);
    expect(screen.getByText("Demais confrontos do card")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver simulação Fight IQ: Atleta 3A contra Atleta 3B" }))
      .toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Ver card: Atleta 4A contra Atleta 4B" }))
      .toHaveAttribute("href", "/eventos/event-123");
    expect(screen.getAllByText("Luta principal")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /Ver simulação Fight IQ:/ })).toHaveLength(4);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.querySelectorAll("[data-fight-iq-inline='card']")).toHaveLength(3);
  });
});

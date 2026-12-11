import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { EventSummary, FightEvent } from "@/data/schema";
import { FeaturedEventContext, verifiedMainTitle } from "./FeaturedEventContext";

const base: EventSummary = {
  id: "1111111111111111", name: "UFC 335: Oliveira vs Lopes",
  date: "2026-12-12", location: "Las Vegas", status: "upcoming",
  bout_count: 12, main: { a_id: "aaaaaaaaaaaaaaaa", b_id: "bbbbbbbbbbbbbbbb",
    a_name: "Charles Oliveira", b_name: "Diego Lopes",
    title_fight: true, weight_class: "Lightweight", result: null },
};
const event: FightEvent = {
  id: base.id, name: base.name, date: base.date, location: base.location,
  status: "upcoming", provenance: {
    source_id: "ufcstats", source_url: null, collected_at: "2026-12-11", content_sha256: null,
  },
  bouts: [
    { id: "3333333333333333", order: 0, a_id: "aaaaaaaaaaaaaaaa", b_id: "bbbbbbbbbbbbbbbb",
      a_name: "Charles Oliveira", b_name: "Diego Lopes", weight_class: "Lightweight",
      title_fight: true, result: null, segment: null, note: null, sources: [] },
    { id: "4444444444444444", order: 1, a_id: "cccccccccccccccc", b_id: "dddddddddddddddd",
      a_name: "Alex Pereira", b_name: "Sergei Pavlovich", weight_class: "Heavyweight",
      title_fight: false, result: null, segment: null, note: null, sources: [] },
  ],
};

vi.mock("@/data/useData", () => ({ useData: () => ({ status: "ready", data: event }) }));
vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: ({ name }: { name: string }) => <span role="img" aria-label={"Foto de " + name}>Foto</span>,
}));

afterEach(cleanup);

describe("destaques contextualizados da home", () => {
  it("identifica cinturão BMF somente no evento e confronto verificados", () => {
    expect(verifiedMainTitle(base)?.label).toBe("Cinturão BMF");
    expect(verifiedMainTitle({ ...base, name: "UFC 336" })).toBeNull();
    expect(verifiedMainTitle({ ...base, main: { ...base.main!, b_name: "Outro Lutador" } })).toBeNull();
    expect(verifiedMainTitle({ ...base, main: { ...base.main!, title_fight: false } })?.label).toBe("Cinturão BMF");
  });
  it("mostra co-main com fotos e link de comparação", () => {
    render(<MemoryRouter><FeaturedEventContext summary={base} /></MemoryRouter>);
    const section = screen.getByRole("region", { name: "Co-main event" });
    expect(section).toHaveTextContent("Alex Pereira");
    expect(section).toHaveTextContent("Sergei Pavlovich");
    expect(section.querySelectorAll('[role="img"]')).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Alex Pereira.*Sergei Pavlovich/ })).toHaveAttribute(
      "href", "/comparar?a=cccccccccccccccc&b=dddddddddddddddd",
    );
  });
});

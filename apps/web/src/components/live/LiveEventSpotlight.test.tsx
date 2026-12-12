import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { EventSummary, FightEvent } from "@/data/schema";
import { useData } from "@/data/useData";
import { useLiveEvent } from "@/data/useLiveEvent";
import { useEspnLive } from "@/data/espnLive";
import { LiveEventSpotlight } from "./LiveEventSpotlight";

vi.mock("@/data/useData", () => ({ useData: vi.fn() }));
vi.mock("@/data/useLiveEvent", () => ({ useLiveEvent: vi.fn() }));
vi.mock("@/data/espnLive", async (getOriginal) => {
  const original = await getOriginal<typeof import("@/data/espnLive")>();
  return { ...original, useEspnLive: vi.fn() };
});
vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: ({ name }: { name: string }) => <span aria-label={"Foto de " + name} role="img" />,
}));

const summary: EventSummary = {
  id: "75279a6b99f028cc", date: "2026-12-12", status: "upcoming",
  name: "UFC 335: Oliveira vs. Lopes", location: "Las Vegas", bout_count: 13,
  main: {
    a_id: "aaaaaaaaaaaaaaaa", a_name: "Charles Oliveira",
    b_id: "bbbbbbbbbbbbbbbb", b_name: "Diego Lopes",
    weight_class: "Lightweight", title_fight: false, result: null,
  },
};
const fight: FightEvent = {
  id: summary.id, name: summary.name, date: summary.date, status: summary.status,
  location: summary.location,
  provenance: { source_id: "wikipedia", source_url: null, collected_at: "2026-12-11T20:00:00Z", content_sha256: null },
  bouts: [{
    id: "cccccccccccccccc", order: 0, weight_class: "Lightweight",
    title_fight: false, a_id: summary.main!.a_id, a_name: summary.main!.a_name,
    b_id: summary.main!.b_id, b_name: summary.main!.b_name,
    segment: "Main Card", note: null, sources: [], result: null,
  }],
};

const stubData = (list: EventSummary[] = [summary]) => {
  vi.mocked(useData).mockImplementation((_load, key) => (
    key === "events" ? { status: "ready", data: list } : { status: "ready", data: fight }
  ) as never);
};
const renderBanner = () => render(<MemoryRouter><LiveEventSpotlight /></MemoryRouter>);
beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-12T22:10:00Z"));
  stubData();
  vi.mocked(useLiveEvent).mockReturnValue({ status: "disabled", provider: null, bouts: new Map() });
  vi.mocked(useEspnLive).mockReturnValue({ status: "unavailable", event: null, fetchedAt: null });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Faixa global do evento", () => {
  it("aparece no sábado em todas as rotas e nunca inventa live", () => {
    renderBanner();
    const banner = screen.getByRole("region", { name: "Destaque da noite de luta" });
    expect(within(banner).getByText("DIA DE UFC")).toBeInTheDocument();
    expect(within(banner).getAllByText(summary.name).length).toBeGreaterThan(0);
    expect(within(banner).getByText(/sem luta ao vivo confirmada/i)).toBeInTheDocument();
    expect(within(banner).queryByText("AO VIVO")).not.toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: /Ver Event Center/ }))
      .toHaveAttribute("href", "/eventos/" + summary.id + "#noite-de-luta");
  });
  it("oferece detalhes por toque/clique e permite fechar pelo mesmo botão", () => {
    renderBanner();
    const details = screen.getByRole("button", { name: "Detalhes do acompanhamento" });
    expect(details).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(details);
    expect(screen.getByRole("button", { name: "Fechar detalhes do acompanhamento" }))
      .toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: "Detalhes do evento em destaque" }).className).toContain("block");
    expect(screen.getByRole("link", { name: "Analisar confronto: Charles Oliveira contra Diego Lopes" }))
      .toHaveAttribute("href", "/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb");
    expect(screen.getByRole("link", { name: /Abrir noite de luta/ }))
      .toHaveAttribute("href", "/eventos/" + summary.id + "#noite-de-luta");
    fireEvent.click(screen.getByRole("button", { name: "Fechar detalhes do acompanhamento" }));
    expect(screen.getByRole("button", { name: "Detalhes do acompanhamento" }))
      .toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("group", { name: "Detalhes do evento em destaque" }).className).toBe("border-t border-line-soft bg-surface shadow-[0_18px_36px_-24px_rgba(0,0,0,.7)] hidden");
  });
  it("só mostra AO VIVO com luta e feed verificados", () => {
    vi.mocked(useLiveEvent).mockReturnValue({
      status: "live", provider: "licenciado",
      bouts: new Map([[
        fight.bouts[0]!.id,
        {
          bout_id: fight.bouts[0]!.id,
          a: { fighter_id: fight.bouts[0]!.a_id!, significant_strikes: 12, takedowns: 1, knockdowns: null, submission_attempts: null },
          b: { fighter_id: fight.bouts[0]!.b_id!, significant_strikes: 8, takedowns: 0, knockdowns: null, submission_attempts: null },
          status: "round", round: 2, clock: "3:12", result: null,
        },
      ]]),
    });
    renderBanner();
    expect(screen.getByText("AO VIVO")).toBeInTheDocument();
    expect(screen.getByText("Charles Oliveira × Diego Lopes")).toBeInTheDocument();
    expect(screen.getAllByText("Round 2 · 3:12").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Detalhes do acompanhamento" }));
    expect(screen.getByText("Golpes significativos: 12 × 8")).toBeInTheDocument();
    expect(screen.getByText("Quedas: 1 × 0")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver Event Center/ }))
      .toHaveAttribute("href", "/eventos/" + summary.id + "?luta=" + fight.bouts[0]!.id + "#noite-de-luta");
    expect(screen.getByRole("link", { name: /Abrir noite de luta/ }))
      .toHaveAttribute("href", "/eventos/" + summary.id + "?luta=" + fight.bouts[0]!.id + "#noite-de-luta");
  });
  it("destaca status verificado mesmo quando a fonte não fornece round ou relógio", () => {
    vi.mocked(useLiveEvent).mockReturnValue({
      status: "live", provider: "api_sports_mma",
      bouts: new Map([[
        fight.bouts[0]!.id, {
          bout_id: fight.bouts[0]!.id,
          a: { fighter_id: fight.bouts[0]!.a_id!, significant_strikes: null, takedowns: null, knockdowns: null, submission_attempts: null },
          b: { fighter_id: fight.bouts[0]!.b_id!, significant_strikes: null, takedowns: null, knockdowns: null, submission_attempts: null },
          status: "in_progress", round: null, clock: null, result: null,
        },
      ]]),
    });
    renderBanner();
    expect(screen.getByText("AO VIVO")).toBeInTheDocument();
    expect(screen.getAllByText(/Em andamento · round não informado/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Round 2/)).not.toBeInTheDocument();
  });

  it("permanece sem live quando a fonte está ativa mas nenhum round foi observado", () => {
    vi.mocked(useLiveEvent).mockReturnValue({ status: "live", provider: "licenciado", bouts: new Map() });
    renderBanner();
    expect(screen.queryByText("AO VIVO")).not.toBeInTheDocument();
    expect(screen.getByText(/aguardando luta em andamento/)).toBeInTheDocument();
  });
  it("destaca walkouts da ESPN sem dizer que existe round, relógio ou golpe confirmado", () => {
    vi.mocked(useEspnLive).mockReturnValue({
      status: "ready", fetchedAt: "2026-12-12T22:10:00Z",
      event: {
        id: "600061401", name: summary.name, short_name: "UFC 335",
        date: "2026-12-12T22:00:00Z",
        bouts: [{
          id: "401936140", fighters: [{ id: "5310567", name: "Roque Conceição" }, { id: "5399264", name: "Nilson Rojas" }],
          state: "walkouts", round: null, clock: null, detail: "Walkouts", winner_id: null, division: "Flyweight",
        }],
      },
    });
    renderBanner();
    expect(screen.getByText("AO VIVO")).toBeInTheDocument();
    expect(screen.getAllByText("Roque Conceição × Nilson Rojas").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Entradas no octógono · ESPN, informação provisória/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Round 2/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Detalhes do acompanhamento" }));
    expect(screen.getByText(/Placar ESPN atualizado automaticamente/)).toBeInTheDocument();
  });

  it("não ocupa espaço fora do fim de semana do evento", () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-04T22:00:00Z"));
    renderBanner();
    expect(screen.queryByRole("region", { name: "Destaque da noite de luta" })).not.toBeInTheDocument();
  });
});

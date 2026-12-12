import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import type { FightEvent } from "@/data/schema";
import type { useLiveEvent } from "@/data/useLiveEvent";
import { EventNightCenter, eventNightStatus, nightCardOrder } from "./EventNightCenter";
import { useEspnLive } from "@/data/espnLive";
import { vi, beforeEach } from "vitest";

vi.mock("@/data/espnLive", async (getOriginal) => {
  const original = await getOriginal<typeof import("@/data/espnLive")>();
  return { ...original, useEspnLive: vi.fn() };
});

const event = {
  id: "1111111111111111",
  name: "UFC 999",
  date: "2027-01-30",
  location: "Cidade",
  status: "upcoming",
  provenance: { source_id: "wikipedia", source_url: null, collected_at: "2026-12-11T10:00:00Z", content_sha256: null },
  bouts: [
    { id: "2222222222222222", order: 0, weight_class: "Flyweight", title_fight: false,
      a_id: "aaaaaaaaaaaaaaaa", a_name: "Atleta Principal A", b_id: "bbbbbbbbbbbbbbbb", b_name: "Atleta Principal B",
      segment: "Main Card", note: null, sources: [], result: null },
    { id: "3333333333333333", order: 1, weight_class: "Lightweight", title_fight: false,
      a_id: "cccccccccccccccc", a_name: "Atleta Preliminar A", b_id: "dddddddddddddddd", b_name: "Atleta Preliminar B",
      segment: "Preliminaries", note: null, sources: [], result: null },
  ],
} satisfies FightEvent;
type State = ReturnType<typeof useLiveEvent>;
const offline: State = { status: "disabled", bouts: new Map(), provider: null };
afterEach(cleanup);
beforeEach(() => vi.mocked(useEspnLive).mockReturnValue({ status: "unavailable", event: null, fetchedAt: null }));

describe("Event Center 3.0", () => {
  it("mantém ordenação imutável da navegação sem alegar horário exato", () => {
    expect(nightCardOrder(event.bouts).map((b) => b.order)).toEqual([1, 0]);
    expect(event.bouts[0]!.order).toBe(0);
  });
  it("não declara live sem fonte verificada", () => {
    expect(eventNightStatus(event, offline)).toBe("Fonte ao vivo ainda não conectada");
    expect(eventNightStatus(event, { ...offline, status: "stale" })).toContain("desatualizados");
    expect(eventNightStatus(event, { ...offline, status: "live", provider: "licensed" })).toBe("Feed ao vivo verificado");
  });
  it("navega pelo card e filtra sem página extra ou modal", () => {
    render(<MemoryRouter><EventNightCenter event={event} live={offline}/></MemoryRouter>);
    const panel = screen.getByRole("region", { name: "Event Center 3.0 — modo noite de luta" });
    expect(within(panel).getByText(/Sem telemetria verificada/)).toBeInTheDocument();
    expect(within(panel).getByText(/Ordem aproximada/)).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Principal" }));
    expect(within(panel).getByRole("button", { name: "Principal" })).toHaveAttribute("aria-pressed", "true");
    expect(within(panel).getAllByRole("button").some((button) => button.textContent?.includes("Atleta Principal A"))).toBe(true);
    expect(within(panel).getAllByRole("button").some((button) => button.textContent?.includes("Atleta Preliminar A"))).toBe(false);
    fireEvent.click(within(panel).getByRole("button", { name: /Todas/ }));
    expect(within(panel).getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "true");
  });
  it("só mostra estatísticas ao vivo quando o status é fresh", () => {
    const observed = {
      bout_id: event.bouts[1]!.id,
      status: "round" as const, round: 2, clock: "1:42",
      result: null,
      a: { fighter_id: "cccccccccccccccc", significant_strikes: 17, takedowns: 1, knockdowns: 0, submission_attempts: 0 },
      b: { fighter_id: "dddddddddddddddd", significant_strikes: 12, takedowns: 0, knockdowns: 0, submission_attempts: 1 },
    };
    const live: State = { status: "live", provider: "licenciado", bouts: new Map([[observed.bout_id, observed]]) };
    render(<MemoryRouter><EventNightCenter event={event} live={live} /></MemoryRouter>);
    expect(screen.getByText("Feed ao vivo verificado")).toBeInTheDocument();
    expect(screen.getAllByText(/Round 2 · 1:42/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Golpes significativos: 17 \/ 12/)).toBeInTheDocument();
  });
  it("mantém o confronto escolhido em URL compartilhável e permite voltar ao acompanhamento automático", () => {
    const observed = {
      bout_id: event.bouts[1]!.id, status: "round" as const, round: 2, clock: "1:42",
      result: null,
      a: { fighter_id: "cccccccccccccccc", significant_strikes: 17, takedowns: 1, knockdowns: 0, submission_attempts: 0 },
      b: { fighter_id: "dddddddddddddddd", significant_strikes: 12, takedowns: 0, knockdowns: 0, submission_attempts: 1 },
    };
    const live: State = { status: "live", provider: "licenciado", bouts: new Map([[observed.bout_id, observed]]) };
    function RouteState() {
      const location = useLocation();
      return <output data-testid="url"> {location.search}{location.hash}</output>;
    }
    render(<MemoryRouter initialEntries={["/eventos/1111111111111111#noite-de-luta"]}>
      <EventNightCenter event={event} live={live} /><RouteState/>
    </MemoryRouter>);
    expect(screen.getByRole("progressbar", { name: "Progresso de resultados oficiais" }))
      .toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByText("Acompanhando automaticamente")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver confronto: Atleta Preliminar A contra Atleta Preliminar B" }))
      .toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Ver confronto: Atleta Principal A contra Atleta Principal B" }));
    expect(screen.getByTestId("url").textContent).toContain("luta=2222222222222222");
    expect(screen.getByTestId("url").textContent).toContain("#noite-de-luta");
    expect(screen.getByRole("button", { name: "Seguir luta atual" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Seguir luta atual" }));
    expect(screen.getByTestId("url").textContent).not.toContain("luta=");
    expect(screen.getByRole("button", { name: "Ver confronto: Atleta Preliminar A contra Atleta Preliminar B" }))
      .toHaveAttribute("aria-pressed", "true");
  });
  it("mostra placar ESPN separado mesmo com a fonte licenciada desativada", () => {
    vi.mocked(useEspnLive).mockReturnValue({
      status: "ready", fetchedAt: "2026-12-12T22:10:00Z",
      event: { id: "600061401", name: event.name, short_name: "UFC 999",
        date: "2027-01-30T20:00:00Z",
        bouts: [{
          id: "401936140", fighters: [{ id: "5310567", name: "Atleta Preliminar A" }, { id: "5399264", name: "Atleta Preliminar B" }],
          state: "walkouts", round: null, clock: null, detail: "Walkouts", winner_id: null, division: "Lightweight",
        }],
      },
    });
    render(<MemoryRouter><EventNightCenter event={event} live={offline} /></MemoryRouter>);
    const espn = screen.getByRole("region", { name: "Placar ESPN" });
    expect(within(espn).getByText(/Acompanhamento ESPN/)).toBeInTheDocument();
    expect(within(espn).getAllByText(/Entradas no octógono/).length).toBeGreaterThan(0);
    expect(within(espn).getByRole("button", { name: "Abrir confronto atual" })).toBeInTheDocument();
    expect(screen.getByText(/AO VIVO · placar ESPN/)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Progresso de resultados oficiais" })).toHaveAttribute("aria-valuenow", "0");
  });
  it("abre confronto específico por URL, sem exigir fonte Live", () => {
    render(<MemoryRouter initialEntries={["/eventos/1111111111111111?luta=3333333333333333#noite-de-luta"]}>
      <EventNightCenter event={event} live={offline} />
    </MemoryRouter>);
    expect(screen.getByRole("button", { name: "Ver confronto: Atleta Preliminar A contra Atleta Preliminar B" }))
      .toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Ver confronto: Atleta Principal A contra Atleta Principal B" }))
      .toHaveAttribute("aria-pressed", "false");
    const navigator = screen.getByRole("button", { name: "Ver confronto: Atleta Preliminar A contra Atleta Preliminar B" }).parentElement;
    expect(navigator?.className).toContain("overflow-x-auto");
    expect(screen.queryByText("Seguir luta atual")).not.toBeInTheDocument();
  });

});

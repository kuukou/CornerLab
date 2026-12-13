import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { EventSummary, FightEvent } from "@/data/schema";
import type { EspnEvent } from "@/data/espnLive";
import { useData } from "@/data/useData";
import { LatestEventBriefing } from "./LatestEventBriefing";

vi.mock("@/data/useData", () => ({ useData: vi.fn() }));
vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: ({ name }: { name: string }) => <span role="img" aria-label={"Foto de " + name} />,
}));

const summary: EventSummary = {
  id: "1111111111111111", name: "UFC Fight Night: Tavares vs. Volkov",
  date: "2026-12-05", location: "Riyadh, Saudi Arabia", status: "completed",
  bout_count: 3,
  main: {
    a_id: "aaaaaaaaaaaaaaaa", a_name: "Charles Oliveira",
    b_id: "bbbbbbbbbbbbbbbb", b_name: "Diego Lopes",
    weight_class: "Lightweight", title_fight: false,
    result: { winner_id: "aaaaaaaaaaaaaaaa", outcome: "win", method: "KO/TKO",
      method_detail: "Punches to Head", round: 2, time: "4:58" },
  },
};
const event: FightEvent = {
  ...summary,
  provenance: {
    source_id: "ufcstats_mirror", source_url: "https://www.ufcstats.com/event-details/1111111111111111",
    collected_at: "2026-12-06T08:00:00Z", content_sha256: null,
  },
  bouts: [
    {
      id: "2222222222222222", order: 0, weight_class: "Lightweight", title_fight: false,
      a_id: "aaaaaaaaaaaaaaaa", a_name: "Charles Oliveira", b_id: "bbbbbbbbbbbbbbbb", b_name: "Diego Lopes",
      result: { winner_id: "aaaaaaaaaaaaaaaa", outcome: "win", method: "KO/TKO",
        method_detail: "Punches to Head", round: 2, time: "4:58" }, segment: "Main Card", note: null, sources: [],
    },
    {
      id: "3333333333333333", order: 1, weight_class: "Welterweight", title_fight: false,
      a_id: "cccccccccccccccc", a_name: "Alex Pereira", b_id: "dddddddddddddddd", b_name: "Sergei Pavlovich",
      result: { winner_id: "dddddddddddddddd", outcome: "win", method: "SUB",
        method_detail: "Rear Naked Choke", round: 3, time: "1:42" }, segment: "Main Card", note: null, sources: [],
    },
    {
      id: "4444444444444444", order: 2, weight_class: "Featherweight", title_fight: false,
      a_id: "eeeeeeeeeeeeeeee", a_name: "Brandon Moreno", b_id: "ffffffffffffffff", b_name: "Charles Johnson",
      result: { winner_id: "eeeeeeeeeeeeeeee", outcome: "win", method: "U-DEC",
        method_detail: null, round: 3, time: "5:00" }, segment: "Preliminaries", note: null, sources: [],
    },
  ],
};

const mirrorUnavailable = { status: "error", error: new Error("mirror unavailable") };
const setDataStates = (
  eventState: unknown = { status: "ready", data: event },
  espnState: unknown = mirrorUnavailable,
  rosterState: unknown = { status: "ready", data: [] },
) => vi.mocked(useData).mockImplementation((_loader, key) => {
  if (key === "espn-history") return espnState as never;
  if (key === "espn-briefing-fighters") return rosterState as never;
  return eventState as never;
});
beforeEach(() => setDataStates());
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Briefing de evento concluído", () => {
  it("prioriza o evento ESPN mais recente quando já está encerrado, sem inventar método ou tempo", () => {
    const espnEvent: EspnEvent = {
      id: "600061401", name: "UFC 335: Oliveira vs. Lopes", short_name: "UFC 335",
      date: "2026-12-12T22:00:00Z",
      bouts: [
        { id: "401936140", fighters: [{ id: "5310567", name: "Roque Conceição", record: "13-3-0", country: "Brazil" }, { id: "5399264", name: "Nilson Rojas", record: "9-2-0", country: "Chile" }],
          state: "final", round: null, clock: null, detail: "Final", winner_id: null, division: "Flyweight", scheduled_rounds: 3 },
        { id: "401928327", fighters: [{ id: "4217395", name: "Sergei Pavlovich", record: "21-4-0", country: "Russia" }, { id: "4705658", name: "Alex Pereira", record: "14-4-0", country: "Brazil" }],
          state: "final", round: null, clock: null, detail: "Final", winner_id: "4705658", division: "Heavyweight", scheduled_rounds: 5 },
        { id: "401913649", fighters: [{ id: "2504169", name: "Charles Oliveira", record: "37-12-0", country: "Brazil" }, { id: "4881999", name: "Diego Lopes", record: "29-8-0", country: "Brazil" }],
          state: "final", round: null, clock: null, detail: "Final", winner_id: "4881999", division: "Lightweight", scheduled_rounds: 5 },
      ],
    };
    const report = {
      schema_version: 1 as const, source: "espn_scoreboard" as const,
      fetched_at: "2026-12-13T10:00:00Z", source_updated_at: null, events: [espnEvent],
    };
    setDataStates(
      { status: "ready", data: event },
      { status: "ready", data: report },
    );
    render(<MemoryRouter><LatestEventBriefing summary={summary} /></MemoryRouter>);
    const panel = screen.getByRole("region", { name: "Briefing do último evento" });
    expect(within(panel).getByRole("heading", { name: espnEvent.name })).toBeInTheDocument();
    expect(within(panel).getByText("3/3")).toBeInTheDocument();
    expect(within(panel).getAllByText("Diego Lopes venceu").length).toBeGreaterThan(0);
    expect(within(panel).getByText("Alex Pereira venceu")).toBeInTheDocument();
    expect(within(panel).getByText("Vencedor não identificado pela ESPN")).toBeInTheDocument();
    expect(within(panel).getByText(/método, round final e tempo não publicados no espelho/)).toBeInTheDocument();
    expect(within(panel).getAllByText("37-12-0 · Brazil").length).toBeGreaterThan(0);
    expect(within(panel).getByText("Resultado provisório · ESPN")).toBeInTheDocument();
  });

  it("resume o último evento e mostra os resultados oficiais de cada luta", () => {
    render(<MemoryRouter><LatestEventBriefing summary={summary} /></MemoryRouter>);
    const panel = screen.getByRole("region", { name: "Briefing do último evento" });
    expect(within(panel).getByRole("heading", { name: event.name })).toBeInTheDocument();
    expect(within(panel).getByText("3/3")).toBeInTheDocument();
    expect(within(panel).getByText("KO / TKO").parentElement).toHaveTextContent("1");
    expect(within(panel).getByText("Finalizações").parentElement).toHaveTextContent("1");
    expect(within(panel).getByText("Decisões").parentElement).toHaveTextContent("1");
    expect(within(panel).getAllByText("Charles Oliveira venceu").length).toBeGreaterThan(0);
    expect(within(panel).getAllByText("KO/TKO · R2 · 4:58").length).toBeGreaterThan(0);
    expect(within(panel).getByText("3 de 3 lutas com resultado publicado. 2 terminaram antes da decisão (67% do card com resultado).")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Ver resultado: Alex Pereira contra Sergei Pavlovich" })).toBeInTheDocument();
    expect(within(panel).getByText("Rear Naked Choke")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Abrir Event Center completo" })).toHaveAttribute("href", "/eventos/" + event.id);
  });

  it("não inventa vencedor quando há empate ou resultado ausente", () => {
    const incomplete: FightEvent = {
      ...event,
      bouts: [
        { ...event.bouts[0]!, result: { winner_id: null, outcome: "draw", method: "M-DEC", method_detail: null, round: 3, time: "5:00" } },
        { ...event.bouts[1]!, result: null },
      ],
    };
    setDataStates({ status: "ready", data: incomplete });
    render(<MemoryRouter><LatestEventBriefing summary={summary} /></MemoryRouter>);
    const panel = screen.getByRole("region", { name: "Briefing do último evento" });
    expect(within(panel).getAllByText("Empate").length).toBeGreaterThan(0);
    expect(within(panel).getByText("Sem resultado publicado")).toBeInTheDocument();
    expect(within(panel).queryByText("Charles Oliveira venceu")).not.toBeInTheDocument();
  });

  it("não atribui vencedor quando os IDs dos atletas e do resultado estão ausentes", () => {
    const withoutIdentities: EventSummary = {
      ...summary,
      main: {
        ...summary.main!,
        a_id: null,
        b_id: null,
        result: { ...summary.main!.result!, winner_id: null },
      },
    };
    setDataStates({ status: "error", error: new Error("offline") });
    render(<MemoryRouter><LatestEventBriefing summary={withoutIdentities} /></MemoryRouter>);
    const panel = screen.getByRole("region", { name: "Briefing do último evento" });
    expect(within(panel).queryByText(/venceu a luta principal/)).not.toBeInTheDocument();
    expect(within(panel).getByText("O detalhamento luta a luta está temporariamente indisponível.")).toBeInTheDocument();
  });

  it("mantém uma prévia útil quando o detalhamento do evento falha", () => {
    vi.mocked(useData).mockReturnValue({ status: "error", error: new Error("offline") } as never);
    render(<MemoryRouter><LatestEventBriefing summary={summary} /></MemoryRouter>);
    const panel = screen.getByRole("region", { name: "Briefing do último evento" });
    expect(within(panel).getByText("Charles Oliveira venceu a luta principal.")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Abrir Event Center →" })).toHaveAttribute("href", "/eventos/" + summary.id);
  });
});

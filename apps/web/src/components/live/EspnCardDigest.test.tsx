import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { EspnEvent } from "@/data/espnLive";
import { EspnCardDigest, EspnFightDetails } from "./EspnCardDigest";

vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: ({ name }: { name: string }) => <span role="img" aria-label={"Foto: " + name} />,
}));
afterEach(cleanup);

const espn: EspnEvent = {
  id: "600061401", name: "UFC 335: Oliveira vs. Lopes",
  date: "2026-12-12T22:00:00Z", short_name: "UFC 335",
  bouts: [
    { id: "401936140", state: "final", round: null, clock: null, detail: "Final",
      winner_id: "5310567", division: "Flyweight", scheduled_rounds: 3, broadcast: "Paramount+",
      activity: ["Results", "Fight Over", "Round End"],
      fighters: [
        { id: "5310567", name: "Roque Conceição", record: "13-3-0", country: "Brazil" },
        { id: "5399264", name: "Nilson Rojas", record: "9-2-0", country: "Chile" },
      ],
    },
    { id: "401938971", state: "live", round: 2, clock: "0:35", detail: "R2, 0:35",
      winner_id: null, division: "W Strawweight", scheduled_rounds: 3, broadcast: "Paramount+",
      activity: ["Round Start", "Takedown Attempt"], fighters: [
        { id: "3115931", name: "Angela Hill", record: "19-16-0", country: "United States" },
        { id: "5157674", name: "Shanelle Dyer", record: "8-1-0", country: "England" },
      ],
    },
    { id: "401938970", state: "scheduled", round: null, clock: null, detail: "",
      winner_id: null, division: "Featherweight", fighters: [
        { id: "5145575", name: "John Yannis" },
        { id: "5212854", name: "Malcolm Wellmaker" },
      ],
    },
  ],
};

describe("ESPN digest — compact, factual and accessible", () => {
  it("shows current fight, card progress, records, round and recent provisional result", () => {
    render(<MemoryRouter><EspnCardDigest espn={espn} event={null}
      fetchedAt={new Date().toISOString()} delivery="mirror"/></MemoryRouter>);
    const region = screen.getByRole("region", { name: "Resumo ESPN do card" });
    expect(within(region).getByText("Acontecendo agora")).toBeInTheDocument();
    expect(within(region).getByText(/ESPN · espelho periódico/)).toBeInTheDocument();
    expect(within(region).getByText(/Coletado há/)).toBeInTheDocument();
    expect(within(region).getByText("19-16-0")).toBeInTheDocument();
    expect(within(region).getByText("United States")).toBeInTheDocument();
    expect(within(region).getByText("Em andamento · Round 2 · 0:35")).toBeInTheDocument();
    expect(within(region).getByText(/1 concluídas/)).toBeInTheDocument();
    expect(within(region).getByText("Resultados recentes · ESPN")).toBeInTheDocument();
    expect(within(region).getByText(/Roque Conceição venceu/)).toBeInTheDocument();
    expect(within(region).getByText(/Ainda no card/)).toBeInTheDocument();
    expect(within(region).queryByText(/Golpes significativos: [0-9]/)).not.toBeInTheDocument();
  });
  it("reveals source activity only when the user opens the disclosure and never as strike totals", () => {
    render(<MemoryRouter><EspnFightDetails fight={espn.bouts[0]!}/></MemoryRouter>);
    expect(screen.getByText("Vencedor apontado pela ESPN: Roque Conceição · resultado provisório")).toBeInTheDocument();
    expect(screen.getByText("Ocorrências disponíveis no relato da ESPN")).toBeInTheDocument();
    expect(screen.getByText(/não totais confiáveis de golpes ou quedas/)).toBeInTheDocument();
    expect(screen.getByText(/Transmissão listada pela ESPN \(EUA\)/)).toBeInTheDocument();
  });
});

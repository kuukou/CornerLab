import { describe, expect, it } from "vitest";
import type { EventSummary } from "@/data/schema";
import { chooseEventSpotlight, spotlightCaption } from "./eventSpotlight";

const main = (id: string, date: string, status: EventSummary["status"] = "upcoming"): EventSummary => ({
  id,
  date,
  status,
  name: date === "2026-12-12" ? "UFC 335: Oliveira vs. Lopes" : "UFC Fight Night",
  location: "Las Vegas",
  bout_count: 13,
  main: {
    a_id: "aaaaaaaaaaaaaaaa",
    a_name: "Charles Oliveira",
    b_id: "bbbbbbbbbbbbbbbb",
    b_name: "Diego Lopes",
    weight_class: "Lightweight",
    title_fight: false,
    result: null,
  },
});

describe("Destaque automático da noite de luta", () => {
  const fight = main("1111111111111111", "2026-12-12");
  it("abre sozinho antes de sábado, sem afirmar que a luta começou", () => {
    const result = chooseEventSpotlight([fight], Date.parse("2026-12-11T19:00:00Z"));
    expect(result?.phase).toBe("preview");
    expect(result?.startUtc).toBe("2026-12-12T21:00:00Z");
    expect(spotlightCaption(result!.phase)).toBe("Próximo UFC em destaque");
  });
  it("destaca o UFC durante a noite de sábado, sem transformar horário em live", () => {
    const result = chooseEventSpotlight([fight], Date.parse("2026-12-12T22:00:00Z"));
    expect(result).toMatchObject({ phase: "event_day", event: { id: fight.id } });
    expect(spotlightCaption(result!.phase)).not.toMatch(/ao vivo/i);
  });
  it("mantém resultados após conclusão e depois desaparece", () => {
    const done = main(fight.id, fight.date!, "completed");
    expect(chooseEventSpotlight([done], Date.parse("2026-12-13T07:00:00Z"))?.phase).toBe("results");
    expect(chooseEventSpotlight([done], Date.parse("2026-12-13T17:00:00Z"))).toBeNull();
  });
  it("não mostra uma faixa fora da janela ou quando não há datas válidas", () => {
    expect(chooseEventSpotlight([fight], Date.parse("2026-12-01T22:00:00Z"))).toBeNull();
    expect(chooseEventSpotlight([{ ...fight, date: null }])).toBeNull();
    expect(chooseEventSpotlight([])).toBeNull();
  });
  it("prioriza o evento temporalmente mais próximo e só usa horário oficial cadastrado", () => {
    const other = main("2222222222222222", "2026-12-13");
    const selected = chooseEventSpotlight([other, fight], Date.parse("2026-12-12T22:00:00Z"));
    expect(selected?.event.id).toBe(fight.id);
    expect(chooseEventSpotlight([other], Date.parse("2026-12-13T22:00:00Z"))?.startUtc).toBeNull();
  });
});

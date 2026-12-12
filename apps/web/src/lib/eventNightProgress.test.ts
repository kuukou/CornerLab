import { describe, expect, it } from "vitest";
import type { FightEvent } from "@/data/schema";
import type { useLiveEvent } from "@/data/useLiveEvent";
import { boutNightLabel, eventNightProgress } from "./eventNightProgress";

type LiveState = ReturnType<typeof useLiveEvent>;
const event: FightEvent = {
  id: "1111111111111111", name: "UFC teste", date: "2026-12-12",
  location: null, status: "upcoming",
  provenance: { source_id: "wikipedia", source_url: null, collected_at: "2026-12-12T12:00:00Z", content_sha256: null },
  bouts: [
    { id: "2222222222222222", order: 0, a_id: "aaaaaaaaaaaaaaaa", b_id: "bbbbbbbbbbbbbbbb",
      a_name: "A", b_name: "B", segment: "Main Card", title_fight: false, weight_class: null,
      note: null, sources: [], result: null },
    { id: "3333333333333333", order: 1, a_id: "cccccccccccccccc", b_id: "dddddddddddddddd",
      a_name: "C", b_name: "D", segment: "Preliminaries", title_fight: false, weight_class: null,
      note: null, sources: [], result: { winner_id: "cccccccccccccccc", outcome: "win", method: "Decision", method_detail: null, round: 3, time: "5:00" } },
  ],
};
const observed = {
  bout_id: event.bouts[0]!.id, a: { fighter_id: "aaaaaaaaaaaaaaaa", significant_strikes: 9, takedowns: 1, knockdowns: null, submission_attempts: null },
  b: { fighter_id: "bbbbbbbbbbbbbbbb", significant_strikes: 5, takedowns: 0, knockdowns: null, submission_attempts: null },
  status: "round" as const, round: 2, clock: "2:21", result: null,
};
const off: LiveState = { status: "disabled", bouts: new Map(), provider: null };
const verified: LiveState = { status: "live", bouts: new Map([[observed.bout_id, observed]]), provider: "licensed" };

describe("Progresso confiável da noite de luta", () => {
  it("contabiliza somente resultados publicados, mesmo com round verificado", () => {
    expect(eventNightProgress(event, verified)).toMatchObject({ total: 2, official: 1, withoutOfficialResult: 1, active: event.bouts[0], trusted: true });
    expect(boutNightLabel(event.bouts[0]!, observed, true)).toBe("AO VIVO");
    expect(boutNightLabel(event.bouts[1]!, undefined, true)).toBe("Resultado publicado");
  });
  it("nunca identifica luta ativa com fonte indisponível, desatualizada ou evento concluído", () => {
    expect(eventNightProgress(event, off).active).toBeNull();
    expect(eventNightProgress(event, { ...verified, status: "stale" }).active).toBeNull();
    expect(eventNightProgress({ ...event, status: "completed" }, verified).active).toBeNull();
    expect(boutNightLabel(event.bouts[0]!, observed, false)).toBe("Card anunciado");
  });
  it("aceita luta verificada em andamento sem round e sem inventar estatísticas", () => {
    const statusOnly = { ...observed, status: "in_progress" as const, round: null, clock: null,
      a: { ...observed.a, significant_strikes: null, takedowns: null },
      b: { ...observed.b, significant_strikes: null, takedowns: null },
    };
    const live: LiveState = { ...verified, bouts: new Map([[statusOnly.bout_id, statusOnly]]) };
    expect(eventNightProgress(event, live).active?.id).toBe(observed.bout_id);
    expect(boutNightLabel(event.bouts[0]!, statusOnly, true)).toBe("AO VIVO");
    expect(eventNightProgress(event, { ...live, status: "stale" }).active).toBeNull();
  });

  it("fim observado não vira vitória nem aumenta resultado oficial", () => {
    const final = { ...observed, status: "final" as const, clock: null, round: 3, result: "confirmed" as const };
    const live: LiveState = { ...verified, bouts: new Map([[final.bout_id, final]]) };
    expect(eventNightProgress(event, live)).toMatchObject({ official: 1, active: null });
    expect(boutNightLabel(event.bouts[0]!, final, true)).toBe("Fim observado · sem resultado oficial");
  });
  it("não escolhe uma luta arbitrária quando a fonte relata múltiplas em andamento", () => {
    const other = { ...observed, bout_id: event.bouts[1]!.id };
    const twoRunning: LiveState = { ...verified, bouts: new Map([[observed.bout_id, observed], [other.bout_id, other]]) };
    // The second bout has a published result, so it cannot be auto-followed.
    expect(eventNightProgress(event, twoRunning).active?.id).toBe(observed.bout_id);
    const bothUnfinished: FightEvent = { ...event, bouts: event.bouts.map((b) => ({ ...b, result: null })) };
    expect(eventNightProgress(bothUnfinished, twoRunning).active).toBeNull();
  });
});

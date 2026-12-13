import { describe, expect, it, vi } from "vitest";
import { cleanFighterName, matchEspnBout, matchEspnEvent, espnStateLabel, isEspnFresh, inEspnWindow, fetchScoreboardWithFallback, parseEspnHistorySnapshot } from "./espnLive";
import type { EspnBout, EspnEvent } from "./espnLive";
import type { FightEvent } from "./schema";

const snapshot = {
  id: "75279a6b99f028cc", name: "UFC 335: Oliveira vs. Lopes",
  date: "2026-12-12", status: "upcoming",
  bouts: [
    { id: "02fb2dd7c087d0a3", a_name: "Roque Conceição", b_name: "Nilson Rojas",
      a_id: null, b_id: "bf60dd3256801649", order: 12, result: null, note: null,
      segment: null, sources: [], title_fight: false, weight_class: "Flyweight" },
  ],
} as unknown as FightEvent;
const source: EspnBout = {
  id: "401936140", fighters: [{ id: "5310567", name: "Roque Conceicao" }, { id: "5399264", name: "Nilson Rojas" }],
  state: "walkouts", round: null, clock: null, winner_id: null, division: "Flyweight", detail: "Walkouts",
};
const event: EspnEvent = {
  id: "600061401", name: "UFC 335: Oliveira vs. Lopes", short_name: "UFC 335",
  date: "2026-12-12T22:00:00Z", bouts: [source],
};
describe("ESPN scoreboard as separate, provisional information", () => {
  it("recognizes only exact event name and correct event date", () => {
    expect(matchEspnEvent([event], snapshot)?.id).toBe(event.id);
    expect(matchEspnEvent([{ ...event, name: "UFC 336" }], snapshot)).toBe(null);
    expect(matchEspnEvent([{ ...event, date: "2026-12-19T22:00:00Z" }], snapshot)).toBe(null);
    expect(matchEspnEvent([event, event], snapshot)).toBe(null);
  });
  it("can link an ESPN fight despite missing snapshot athlete ID, never changes IDs", () => {
    expect(cleanFighterName("Roque Conceição")).toBe("roque conceicao");
    expect(matchEspnBout([source], snapshot.bouts[0]!)?.id).toBe("401936140");
    expect(snapshot.bouts[0]!.a_id).toBe(null);
    expect(matchEspnBout([{ ...source, fighters: [source.fighters[0], { id: "5399264", name: "Different" }] }], snapshot.bouts[0]!)).toBe(null);
    expect(matchEspnBout([source, source], snapshot.bouts[0]!)).toBe(null);
  });
  it("distinguishes walkouts from fighting, and freshness from source update", () => {
    expect(espnStateLabel(source)).toBe("Entradas no octógono");
    expect(espnStateLabel({ ...source, state: "live", round: 2, clock: "3:12" })).toBe("Em andamento · Round 2 · 3:12");
    expect(isEspnFresh("2026-12-12T22:30:00Z", Date.parse("2026-12-12T22:30:50Z"))).toBe(true);
    expect(isEspnFresh("2026-12-12T22:30:00Z", Date.parse("2026-12-12T22:33:00Z"))).toBe(false);
  });
  it("uses the CORS-enabled ESPN browser fallback when Cloudflare returns 503", async () => {
    const result = {
      schema_version: 1, source: "espn_scoreboard", fetched_at: new Date().toISOString(),
      source_updated_at: null, events: [event],
    };
    const edge = vi.fn(async (): Promise<unknown> => { throw new Error("edge HTTP 503"); });
    const browser = vi.fn(async (): Promise<unknown> => result);
    const snapshot = await fetchScoreboardWithFallback(edge, browser);
    expect(snapshot.events[0]?.bouts[0]?.state).toBe("walkouts");
    expect(edge).toHaveBeenCalledTimes(1);
    expect(browser).toHaveBeenCalledTimes(1);

    const healthyEdge = vi.fn(async (): Promise<unknown> => result);
    const forbiddenDirect = vi.fn(async (): Promise<unknown> => { throw new Error("should not fetch"); });
    expect((await fetchScoreboardWithFallback(healthyEdge, forbiddenDirect)).events).toHaveLength(1);
    expect(forbiddenDirect).not.toHaveBeenCalled();

    const badEdge = vi.fn(async (): Promise<unknown> => ({ ...result, events: "invalid" }));
    const badDirect = vi.fn(async (): Promise<unknown> => ({ ...result, source: "not_espn" }));
    await expect(fetchScoreboardWithFallback(badEdge, badDirect)).rejects.toThrow();
  });

  it("accepts a recent sanitized GitHub mirror when both ESPN transports are blocked", async () => {
    const report = {
      schema_version: 1 as const,
      source: "espn_scoreboard" as const,
      fetched_at: new Date(Date.now() - 6 * 60_000).toISOString(),
      source_updated_at: null,
      events: [event],
    };
    const failedEdge = vi.fn(async () => { throw new Error("Cloudflare 503"); });
    const deniedCors = vi.fn(async () => { throw new TypeError("blocked by CORS"); });
    const mirror = vi.fn(async () => report);
    const resolved = await fetchScoreboardWithFallback(failedEdge, deniedCors, mirror);
    expect(resolved.delivery).toBe("mirror");
    expect(resolved.events[0]?.bouts[0]?.state).toBe("walkouts");
    expect(failedEdge).toHaveBeenCalledOnce();
    expect(deniedCors).toHaveBeenCalledOnce();
    expect(mirror).toHaveBeenCalledOnce();
    const expired = { ...report, fetched_at: new Date(Date.now() - 30 * 60_000).toISOString() };
    await expect(fetchScoreboardWithFallback(failedEdge, deniedCors, async () => expired))
      .rejects.toThrow(/Nenhum placar ESPN recente/);
  });

  it("accepts retained completed-event snapshots for historical briefing without treating them as fresh Live", () => {
    const now = Date.parse("2026-12-13T16:00:00Z");
    const report = {
      schema_version: 1 as const,
      source: "espn_scoreboard" as const,
      fetched_at: "2026-12-13T10:00:00Z",
      source_updated_at: null,
      events: [{ ...event, bouts: [{ ...source, state: "final" as const, winner_id: "5310567" }] }],
    };
    const retained = parseEspnHistorySnapshot(report, now);
    expect(retained.delivery).toBe("mirror");
    expect(retained.events[0]?.bouts[0]?.state).toBe("final");
    expect(isEspnFresh(retained.fetched_at, now)).toBe(false);
    expect(() => parseEspnHistorySnapshot({
      ...report, fetched_at: "2026-12-01T10:00:00Z",
    }, now)).toThrow(/expirado/);
    expect(() => parseEspnHistorySnapshot({ ...report, events: "bad" }, now))
      .toThrow(/inválido/);
  });

  it("fetches only around upcoming event windows, not for historical cards", () => {
    const now = Date.parse("2026-12-12T22:34:00Z");
    expect(inEspnWindow(snapshot, now)).toBe(true);
    expect(inEspnWindow({ ...snapshot, status: "completed" }, now)).toBe(false);
    expect(inEspnWindow(snapshot, Date.parse("2027-01-01T12:00:00Z"))).toBe(false);
  });
});

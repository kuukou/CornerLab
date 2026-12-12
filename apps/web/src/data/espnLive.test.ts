import { describe, expect, it } from "vitest";
import { cleanFighterName, matchEspnBout, matchEspnEvent, espnStateLabel, isEspnFresh, inEspnWindow } from "./espnLive";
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
  it("fetches only around upcoming event windows, not for historical cards", () => {
    const now = Date.parse("2026-12-12T22:34:00Z");
    expect(inEspnWindow(snapshot, now)).toBe(true);
    expect(inEspnWindow({ ...snapshot, status: "completed" }, now)).toBe(false);
    expect(inEspnWindow(snapshot, Date.parse("2027-01-01T12:00:00Z"))).toBe(false);
  });
});

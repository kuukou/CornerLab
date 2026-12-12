import { describe, expect, it } from "vitest";
import type { FightEvent } from "@/data/schema";
import type { LiveEvent } from "@/data/liveSchema";
import { LiveEventSchema, LiveAvailabilitySchema } from "@/data/liveSchema";
import { acceptLiveSequence, assessLiveEvent } from "./liveGuards";

const EVENT = "1".repeat(16);
const BOUT = "2".repeat(16);
const A = "a".repeat(16);
const B = "b".repeat(16);
const NOW = Date.parse("2026-12-08T22:00:30Z");
const current = {
  id: EVENT,
  name: "Evento",
  date: "2026-12-08",
  location: null,
  status: "upcoming",
  bouts: [{ id: BOUT, order: 0, weight_class: null, title_fight: false,
    a_id: A, a_name: "Atleta A", b_id: B, b_name: "Atleta B",
    result: null, segment: null, note: null, sources: [] }],
  provenance: { source_id: "wikipedia", source_url: null,
    collected_at: "2026-12-08T21:00:00Z", content_sha256: null },
} satisfies FightEvent;

const live = {
  schema_version: 1, event_id: EVENT, provider: "contracted-provider",
  sequence: 4, observed_at: "2026-12-08T22:00:00Z",
  received_at: "2026-12-08T22:00:10Z", official: true,
  bouts: [{
    bout_id: BOUT, status: "round", round: 2, clock: "3:42", result: null,
    a: { fighter_id: A, significant_strikes: 40, takedowns: 1, knockdowns: 0, submission_attempts: 0 },
    b: { fighter_id: B, significant_strikes: 30, takedowns: 0, knockdowns: 0, submission_attempts: 1 },
  }],
} satisfies LiveEvent;

describe("CornerLab Live source guards", () => {
  it("defaults to an explicitly disconnected source", () => {
    expect(LiveAvailabilitySchema.parse({
      schema_version: 1, mode: "disabled", provider: null, updated_at: null,
    }).mode).toBe("disabled");
    expect(LiveAvailabilitySchema.safeParse({
      schema_version: 1, mode: "disabled", provider: "invented", updated_at: null,
    }).success).toBe(false);
  });

  it("accepts only fresh official observations with exact event and both corners", () => {
    const parsed = LiveEventSchema.parse(live);
    const report = assessLiveEvent(current, parsed, "contracted-provider", NOW);
    expect(report.state).toBe("fresh");
    expect(report.verifiedBouts.get(BOUT)?.a.significant_strikes).toBe(40);
  });

  it("supports verified fight-in-progress with unknown round and no guessed clock", () => {
    const statusOnly = { ...live, bouts: [{ ...live.bouts[0]!,
      status: "in_progress" as const, round: null, clock: null,
      a: { ...live.bouts[0]!.a, significant_strikes: null, takedowns: null, knockdowns: null, submission_attempts: null },
      b: { ...live.bouts[0]!.b, significant_strikes: null, takedowns: null, knockdowns: null, submission_attempts: null },
    }] };
    expect(LiveEventSchema.safeParse(statusOnly).success).toBe(true);
    expect(assessLiveEvent(current, statusOnly, live.provider, NOW).state).toBe("fresh");
    expect(LiveEventSchema.safeParse({ ...statusOnly, bouts: [{ ...statusOnly.bouts[0], clock: "1:00" }] }).success).toBe(false);
    expect(LiveEventSchema.safeParse({ ...statusOnly, bouts: [{ ...statusOnly.bouts[0], round: 1 }] }).success).toBe(false);
  });

  it("rejects wrong provider, event, swapped corners and unknown bout IDs", () => {
    expect(assessLiveEvent(current, { ...live, provider: "other" }, live.provider, NOW).state)
      .toBe("mismatch");
    expect(assessLiveEvent(current, { ...live, event_id: "3".repeat(16) }, live.provider, NOW).state)
      .toBe("mismatch");
    const swapped = { ...live, bouts: [{ ...live.bouts[0]!, a: live.bouts[0]!.b, b: live.bouts[0]!.a }] };
    expect(assessLiveEvent(current, swapped, live.provider, NOW).state).toBe("mismatch");
    const unknown = { ...live, bouts: [{ ...live.bouts[0]!, bout_id: "4".repeat(16) }] };
    expect(assessLiveEvent(current, unknown, live.provider, NOW).state).toBe("mismatch");
  });

  it("does not show anything for unofficial, stale or future-dated observations", () => {
    const unofficial = assessLiveEvent(current, { ...live, official: false }, live.provider, NOW);
    expect(unofficial.state).toBe("unofficial");
    expect(unofficial.verifiedBouts.size).toBe(0);
    const stale = assessLiveEvent(current, live, live.provider, NOW + 200_000);
    expect(stale.state).toBe("stale");
    expect(stale.verifiedBouts.size).toBe(0);
    const futuristic = assessLiveEvent(current, { ...live,
      observed_at: "2026-12-08T22:02:00Z", received_at: "2026-12-08T22:02:01Z",
    }, live.provider, NOW);
    expect(futuristic.state).toBe("stale");
  });

  it("never replaces signed results or active cards which are already completed", () => {
    expect(assessLiveEvent({ ...current, status: "completed" }, live, live.provider, NOW).state)
      .toBe("mismatch");
    const completed = { ...current, bouts: [{ ...current.bouts[0]!,
      result: { outcome: "win" as const, winner_id: A, method: null, method_detail: null, round: 2, time: null },
    }] };
    expect(assessLiveEvent(completed, live, live.provider, NOW).state).toBe("mismatch");
  });

  it("rejects contradictory simultaneous running bouts instead of inventing a current fight", () => {
    const secondId = "5".repeat(16);
    const otherA = "c".repeat(16);
    const otherB = "d".repeat(16);
    const expanded = { ...current, bouts: [
      ...current.bouts,
      { ...current.bouts[0]!, id: secondId, order: 1, a_id: otherA, b_id: otherB },
    ] };
    const disputed: LiveEvent = { ...live, bouts: [
      ...live.bouts,
      { ...live.bouts[0]!, bout_id: secondId,
        a: { ...live.bouts[0]!.a, fighter_id: otherA },
        b: { ...live.bouts[0]!.b, fighter_id: otherB },
      },
    ] };
    const assessment = assessLiveEvent(expanded, disputed, live.provider, NOW);
    expect(assessment.state).toBe("mismatch");
    expect(assessment.verifiedBouts.size).toBe(0);
  });

  it("prevents sequence replay and retrograde timestamps", () => {
    expect(acceptLiveSequence(null, live)).toBe(true);
    expect(acceptLiveSequence(live, live)).toBe(false);
    expect(acceptLiveSequence(live, { ...live, sequence: 5,
      observed_at: "2026-12-08T21:59:59Z",
    })).toBe(false);
    expect(acceptLiveSequence(live, { ...live, sequence: 5 })).toBe(true);
  });

  it("rejects duplicated fights, duplicate corners and illegal counters", () => {
    expect(LiveEventSchema.safeParse({ ...live, bouts: [live.bouts[0], live.bouts[0]] }).success)
      .toBe(false);
    expect(LiveEventSchema.safeParse({ ...live,
      bouts: [{ ...live.bouts[0]!, b: { ...live.bouts[0]!.b, fighter_id: A } }],
    }).success).toBe(false);
    expect(LiveEventSchema.safeParse({ ...live,
      bouts: [{ ...live.bouts[0]!, a: { ...live.bouts[0]!.a, takedowns: -1 } }],
    }).success).toBe(false);
  });
});

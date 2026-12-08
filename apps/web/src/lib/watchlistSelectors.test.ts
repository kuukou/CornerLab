import { describe, expect, it } from "vitest";
import type { FightEvent, FighterSummary } from "@/data/schema";
import { upcomingForWatched, resolveFavorites } from "./watchlistSelectors";

const A = "a".repeat(16), B = "b".repeat(16), C = "c".repeat(16);
const eventId = "1".repeat(16);
function event(status: "upcoming" | "completed", result: null | object = null): FightEvent {
  return {
    id: eventId, name: "CornerLab card", date: "2027-01-17",
    location: null, status,
    bouts: [{
      id: "2".repeat(16), order: 0, weight_class: "Lightweight",
      title_fight: true, a_id: A, b_id: B,
      a_name: "Athlete A", b_name: "Athlete B",
      result: result as FightEvent["bouts"][number]["result"],
      segment: null, note: null, sources: [],
    }],
    provenance: { source_id: "wikipedia", source_url: null, collected_at: "2026-12-08", content_sha256: null },
  };
}

describe("watchlist upcoming card matching", () => {
  it("uses verified ID only, not names, and includes both watched competitors", () => {
    const matches = upcomingForWatched([event("upcoming")], [A, B, C]);
    expect(matches).toHaveLength(2);
    expect(matches.map((m) => m.fighterId)).toEqual([A, B]);
    expect(matches[0]?.opponentName).toBe("Athlete B");
    expect(matches[1]?.opponentName).toBe("Athlete A");
  });

  it("never claims completed card has an upcoming bout", () => {
    expect(upcomingForWatched([event("completed")], [A])).toEqual([]);
    const withResult = event("upcoming", { winner_id: A, outcome: "win", method: null, method_detail: null, round: 3, time: null });
    expect(upcomingForWatched([withResult], [A])).toEqual([]);
  });

  it("does not infer identity from similar names or unknown IDs", () => {
    const e = event("upcoming");
    e.bouts[0]!.a_id = null;
    expect(upcomingForWatched([e], [A])).toEqual([]);
    expect(upcomingForWatched([e], [C])).toEqual([]);
  });

  it("preserves missing fighters instead of silently discarding saved IDs", () => {
    const roster = [
      { id: A, name: "Athlete A" },
      { id: B, name: "Athlete B" },
    ] as FighterSummary[];
    expect(resolveFavorites(roster, [A, C])).toEqual({
      found: [roster[0]], unavailable: [C],
    });
  });
});

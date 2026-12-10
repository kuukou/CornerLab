import { describe, expect, it } from "vitest";
import type { EventSummary } from "@/data/schema";
import { upcomingMainForFavorites } from "./FavoriteMainEventRadar";

const event = (id: string, date: string, fighter: string | null, status: "upcoming" | "completed" = "upcoming"): EventSummary => ({
  id, name: "UFC test " + id, date, location: null, status, bout_count: 12,
  main: fighter === null ? null : {
    a_id: fighter, a_name: "Atleta A", b_id: "bbbbbbbbbbbbbbbb", b_name: "Atleta B",
    weight_class: "Lightweight", title_fight: false, result: null,
  },
});

describe("favorite public main-event agenda", () => {
  it("only shows upcoming events featuring followed main-bout fighters, by date", () => {
    const roster = [
      event("1111111111111111", "2026-12-14", "aaaaaaaaaaaaaaaa"),
      event("2222222222222222", "2026-12-13", "aaaaaaaaaaaaaaaa"),
      event("3333333333333333", "2026-12-10", "aaaaaaaaaaaaaaaa", "completed"),
      event("4444444444444444", "2026-12-11", "cccccccccccccccc"),
      event("5555555555555555", "2026-12-15", null),
    ];
    expect(upcomingMainForFavorites(roster, ["aaaaaaaaaaaaaaaa"]).map((x) => x.id))
      .toEqual(["2222222222222222", "1111111111111111"]);
  });
  it("does not claim upcoming fights when only a missing preliminary identity exists", () => {
    expect(upcomingMainForFavorites([event("1111111111111111", "2026-12-13", "aaaaaaaaaaaaaaaa")],
      ["dddddddddddddddd"])).toEqual([]);
  });
});

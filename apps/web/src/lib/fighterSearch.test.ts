import { describe, expect, it } from "vitest";
import { createFighterSearchIndex, searchFighterIndex } from "./fighterSearch";
import { testProfile } from "@/test/fightIntelligenceFixture";

const a = { ...testProfile("José Aldo", []), nickname: "Scarface" };
const b = { ...testProfile("Amanda Nunes", []), nickname: "Leoa" };
const c = { ...testProfile("Alex Pereira", []), nickname: "Poatan" };

describe("fighter search index", () => {
  const items = [a, b, c];
  const index = createFighterSearchIndex(items);
  it("matches names and nicknames with accents ignored", () => {
    expect(searchFighterIndex(index, "JOSE").map((f) => f.name)).toEqual(["José Aldo"]);
    expect(searchFighterIndex(index, "poatan").map((f) => f.name)).toEqual(["Alex Pereira"]);
    expect(searchFighterIndex(index, "LEOA").map((f) => f.name)).toEqual(["Amanda Nunes"]);
  });
  it("preserves original order, enforces result limit, and doesn't modify source", () => {
    expect(searchFighterIndex(index, "", 2).map((f) => f.name)).toEqual(["José Aldo", "Amanda Nunes"]);
    expect(searchFighterIndex(index, " ", 0)).toEqual([]);
    expect(searchFighterIndex(index, "no match")).toEqual([]);
    expect(items).toHaveLength(3);
    expect(items[0]!.name).toBe("José Aldo");
  });
});

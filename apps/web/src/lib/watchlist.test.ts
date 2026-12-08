import { beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  window.localStorage.clear();
  vi.resetModules();
});

describe("watchlist: only valid, bounded, local fighter IDs", () => {
  it("ignores malformed JSON, duplicate, invalid and nonstring IDs", async () => {
    const { parseWatchlist } = await import("./watchlist");
    const id = "a".repeat(16);
    expect(parseWatchlist(null)).toEqual([]);
    expect(parseWatchlist("{bad")).toEqual([]);
    expect(parseWatchlist(JSON.stringify({ ids: [id] }))).toEqual([]);
    expect(parseWatchlist(JSON.stringify([id, id, "ATTACK", 3, "b".repeat(16)])))
      .toEqual([id, "b".repeat(16)]);
    expect(parseWatchlist("x".repeat(6001))).toEqual([]);
    expect(parseWatchlist(JSON.stringify(Array.from({ length: 150 }, (_, i) =>
      i.toString(16).padStart(16, "0"))))).toHaveLength(100);
  });

  it("toggles valid IDs without writing names or external data", async () => {
    const store = await import("./watchlist");
    const id = "a".repeat(16);
    expect(store.toggleWatched("https://evil.invalid")).toBe(false);
    expect(store.toggleWatched(id)).toBe(true);
    expect(window.localStorage.getItem("cornerlab:watchlist:v1")).toBe(JSON.stringify([id]));
    expect(store.toggleWatched(id)).toBe(true);
    expect(window.localStorage.getItem("cornerlab:watchlist:v1")).toBe("[]");
  });

  it("rejects storing favorite 101 without discarding first 100", async () => {
    const ids = Array.from({ length: 100 }, (_, i) => i.toString(16).padStart(16, "0"));
    window.localStorage.setItem("cornerlab:watchlist:v1", JSON.stringify(ids));
    const store = await import("./watchlist");
    expect(store.toggleWatched("f".repeat(16))).toBe(false);
    expect(JSON.parse(window.localStorage.getItem("cornerlab:watchlist:v1")!)).toEqual(ids);
  });

  it("does not claim success if browser denies local storage", async () => {
    const store = await import("./watchlist");
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked");
    });
    expect(store.toggleWatched("e".repeat(16))).toBe(false);
    spy.mockRestore();
  });
});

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
    store.setWatchlistScope(null);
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

describe("watchlist: account isolation and explicit legacy import", () => {
  it("does not expose guest favorites to a signed-in user or another UID", async () => {
    const store = await import("./watchlist");
    const guest = "a".repeat(16);
    const userOne = "b".repeat(16);
    const userTwo = "c".repeat(16);
    store.setWatchlistScope(null);
    expect(store.toggleWatched(guest)).toBe(true);
    store.setWatchlistScope("uid_one");
    expect(store.activeWatchlistUid()).toBe("uid_one");
    expect(store.mergeWatched([])).toEqual({ saved: 0, total: 0 });
    expect(store.toggleWatched(userOne)).toBe(true);
    store.setWatchlistScope("uid_two");
    expect(store.mergeWatched([])).toEqual({ saved: 0, total: 0 });
    expect(store.toggleWatched(userTwo)).toBe(true);
    expect(store.importGuestFavorites("uid_one")).toBeNull();
    store.setWatchlistScope("uid_one");
    expect(store.mergeWatched([])).toEqual({ saved: 0, total: 1 });
    expect(window.localStorage.getItem("cornerlab:watchlist:user:v1:uid_one")).toBe(JSON.stringify([userOne]));
    store.setWatchlistScope("uid_two");
    expect(window.localStorage.getItem("cornerlab:watchlist:user:v1:uid_two")).toBe(JSON.stringify([userTwo]));
    store.setWatchlistScope(null);
    expect(store.readGuestFavorites()).toEqual([guest]);
  });

  it("imports legacy favorites only by explicit action, keeping guest originals intact", async () => {
    const store = await import("./watchlist");
    const old = "d".repeat(16);
    const user = "e".repeat(16);
    store.setWatchlistScope(null);
    expect(store.toggleWatched(old)).toBe(true);
    store.setWatchlistScope("account-123");
    expect(store.toggleWatched(user)).toBe(true);
    expect(store.importGuestFavorites("account-123")).toEqual({ saved: 1, total: 2 });
    expect(window.localStorage.getItem("cornerlab:watchlist:user:v1:account-123"))
      .toBe(JSON.stringify([user, old]));
    expect(store.readGuestFavorites()).toEqual([old]);
    store.setWatchlistScope(null);
    expect(store.readGuestFavorites()).toEqual([old]);
  });

  it("blocks writes during unknown identity and refuses malformed account identifiers", async () => {
    const store = await import("./watchlist");
    expect(store.getWatchlistScopeStatus()).toBe("pending");
    expect(store.toggleWatched("f".repeat(16))).toBe(false);
    store.setWatchlistScope("invalid/uid");
    expect(store.getWatchlistScopeStatus()).toBe("pending");
    expect(store.storageKeyForScope("user:../../other")).toBeNull();
    store.setWatchlistScope(null);
    expect(store.getWatchlistScopeStatus()).toBe("guest");
  });
});

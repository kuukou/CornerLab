import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { FightEvent } from "./schema";
import { api } from "./api";
import { useData } from "./useData";
import { shouldRevalidateEvent, useEventAutoRefresh } from "./useEventAutoRefresh";

vi.mock("./useData", () => ({ useData: vi.fn() }));
vi.mock("./api", () => ({ api: { event: vi.fn(), refreshEvent: vi.fn() } }));
const source: FightEvent = {
  id: "1111111111111111", name: "UFC Teste", date: "2026-12-12", location: null, status: "upcoming",
  provenance: { source_id: "wikipedia", source_url: null, collected_at: "2026-12-12T12:00:00Z", content_sha256: null },
  bouts: [{ id: "2222222222222222", order: 0, weight_class: null, title_fight: false,
    a_id: "aaaaaaaaaaaaaaaa", b_id: "bbbbbbbbbbbbbbbb", a_name: "Atleta A", b_name: "Atleta B",
    note: null, segment: "Main Card", sources: [], result: null }],
};
const completed: FightEvent = { ...source,
  status: "completed",
  provenance: { ...source.provenance, collected_at: "2026-12-12T19:00:00Z" },
  bouts: source.bouts.map((b) => ({ ...b, result: {
    winner_id: b.a_id, outcome: "win" as const, method: "Decision",
    method_detail: null, round: 3, time: "5:00",
  } })),
};
function Probe() {
  const state = useEventAutoRefresh(source.id);
  return <p>{state.status === "ready" ? state.data.bouts.filter(b => b.result).length : "carregando"}</p>;
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-12T18:00:00Z"));
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.mocked(useData).mockReturnValue({ status: "ready", data: source });
  vi.mocked(api.refreshEvent).mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
describe("Event snapshot auto-refresh (separate from Live telemetry)", () => {
  it("only revalidates around upcoming events", () => {
    expect(shouldRevalidateEvent("2026-12-12", "upcoming", Date.parse("2026-12-12T18:00:00Z"))).toBe(true);
    expect(shouldRevalidateEvent("2027-02-01", "upcoming", Date.parse("2026-12-12T18:00:00Z"))).toBe(false);
    expect(shouldRevalidateEvent("2026-12-12", "completed", Date.parse("2026-12-12T18:00:00Z"))).toBe(false);
  });
  it("adopts only a newer validated snapshot while retaining the current card during polling", async () => {
    vi.mocked(api.refreshEvent).mockResolvedValue(completed);
    render(<Probe />);
    expect(screen.getByText("0")).toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(180_000); });
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(api.refreshEvent).toHaveBeenCalledWith(source.id);
  });
  it("preserves the last good card when the refresh request fails", async () => {
    vi.mocked(api.refreshEvent).mockRejectedValue(new Error("network down"));
    render(<Probe />);
    await act(async () => { await vi.advanceTimersByTimeAsync(180_000); });
    expect(screen.getByText("0")).toBeInTheDocument();
  });
  it("rejects an older snapshot even if fetched successfully", async () => {
    vi.mocked(api.refreshEvent).mockResolvedValue({
      ...completed, provenance: { ...completed.provenance, collected_at: "2026-12-12T10:00:00Z" },
    });
    render(<Probe />);
    await act(async () => { await vi.advanceTimersByTimeAsync(180_000); });
    expect(screen.getByText("0")).toBeInTheDocument();
  });
});

import { useEffect, useState } from "react";
import { api } from "./api";
import type { FightEvent } from "./schema";
import { useData, type DataState } from "./useData";

const REFRESH_MS = 180_000;
const DAY = 86_400_000;

/** Use only around the scheduled event. This never invents timing by bout. */
export function shouldRevalidateEvent(date: string | null, status: FightEvent["status"], now = Date.now()): boolean {
  if (!date || status !== "upcoming") return false;
  const start = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(start) && now >= start - DAY && now <= start + 3 * DAY;
}

/**
 * Keep the current verified published snapshot visible during refresh.
 * Updates are accepted only when they pass EventSchema and are not older
 * than the displayed collection. A network failure cannot blank the card.
 * This is periodic snapshot revalidation, NOT a source of round-by-round Live.
 */
export function useEventAutoRefresh(id: string): DataState<FightEvent> {
  const initial = useData(() => api.event(id), "event-" + id);
  const [refreshed, setRefreshed] = useState<{ id: string; event: FightEvent } | null>(null);
  const current = refreshed?.id === id ? refreshed.event :
    initial.status === "ready" ? initial.data : null;

  useEffect(() => {
    if (!current || current.status !== "upcoming") return;
    let cancelled = false;
    let busy = false;
    const revalidate = async () => {
      if (cancelled || busy || document.visibilityState === "hidden" ||
        !shouldRevalidateEvent(current.date, current.status)) return;
      busy = true;
      try {
        const next = await api.refreshEvent(id);
        if (cancelled || next.id !== id) return;
        const currentTime = Date.parse(current.provenance.collected_at);
        const nextTime = Date.parse(next.provenance.collected_at);
        if (!Number.isFinite(nextTime) || (Number.isFinite(currentTime) && nextTime < currentTime)) return;
        setRefreshed((previous) => {
          const shown = previous?.id === id ? previous.event : current;
          const previousTime = Date.parse(shown.provenance.collected_at);
          if (Number.isFinite(previousTime) && nextTime < previousTime) return previous;
          return JSON.stringify(shown) === JSON.stringify(next) ? previous : { id, event: next };
        });
      } catch {
        // Preserve the last valid snapshot. Feed errors are surfaced separately.
      } finally {
        busy = false;
      }
    };
    const onResume = () => { if (document.visibilityState === "visible") void revalidate(); };
    const timer = window.setInterval(() => { void revalidate(); }, REFRESH_MS);
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("online", onResume);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("online", onResume);
    };
  }, [id, current?.status, current?.date, current?.provenance.collected_at]);

  if (initial.status !== "ready") return initial;
  return { status: "ready", data: current ?? initial.data };
}

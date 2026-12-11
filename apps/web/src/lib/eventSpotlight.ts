import type { EventSummary } from "@/data/schema";
import { eventSchedule } from "@/data/eventTiming";

const HOUR = 3_600_000;

export type EventSpotlightSelection = {
  event: EventSummary;
  phase: "preview" | "event_day" | "results";
  startUtc: string | null;
};

/**
 * Presentation window only. The clock never declares a fight underway:
 * only the verified live feed can do that.
 *
 * Opens before the event so Saturday visitors find it on arrival, then
 * leaves the strip up through the next morning. No background requests
 * or inference of UFC round/clock from a scheduled time.
 */
export function chooseEventSpotlight(
  events: readonly EventSummary[], now: number = Date.now(),
): EventSpotlightSelection | null {
  const eligible = events.flatMap((event) => {
    if (!event.date || !/^\d{4}-\d{2}-\d{2}$/.test(event.date)) return [];
    const schedule = eventSchedule(event.name, event.date);
    // Used only as a UI window, not an advertised start time.
    const start = schedule
      ? Date.parse(schedule.eventStartUtc)
      : Date.parse(event.date + "T18:00:00Z");
    if (!Number.isFinite(start)) return [];
    if (now < start - 36 * HOUR || now > start + 18 * HOUR) return [];
    const phase = event.status === "completed" ? "results" as const :
      now < start ? "preview" as const : "event_day" as const;
    return [{ event, phase, startUtc: schedule?.eventStartUtc ?? null, distance: Math.abs(now - start) }];
  });
  eligible.sort((a, b) => a.distance - b.distance);
  const winner = eligible[0];
  if (!winner) return null;
  return { event: winner.event, phase: winner.phase, startUtc: winner.startUtc };
}

export function spotlightCaption(phase: EventSpotlightSelection["phase"]): string {
  if (phase === "results") return "Resultados do evento";
  if (phase === "preview") return "Próximo UFC em destaque";
  return "Dia de UFC · acompanhar card";
}

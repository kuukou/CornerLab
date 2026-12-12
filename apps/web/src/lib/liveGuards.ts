import type { FightEvent } from "@/data/schema";
import type { LiveEvent, LiveBout } from "@/data/liveSchema";

export const LIVE_TTL_MS = 90_000;
const FUTURE_TOLERANCE_MS = 30_000;

export type LiveAssessment =
  | { state: "fresh"; verifiedBouts: ReadonlyMap<string, LiveBout> }
  | { state: "stale" | "mismatch" | "unofficial"; verifiedBouts: ReadonlyMap<string, LiveBout> };

const empty = (): ReadonlyMap<string, LiveBout> => new Map();

function plausibleTime(raw: string, now: number): number | null {
  const value = Date.parse(raw);
  if (!Number.isFinite(value) || value > now + FUTURE_TOLERANCE_MS) return null;
  return value;
}

/**
 * Reconcile exact CornerLab IDs. Any unknown bout or reversed/unknown side
 * invalidates the ENTIRE update rather than silently attaching a wrong score.
 */
export function assessLiveEvent(
  current: FightEvent,
  observation: LiveEvent,
  expectedProvider: string,
  now = Date.now(),
): LiveAssessment {
  if (current.status !== "upcoming" || observation.event_id !== current.id ||
      observation.provider !== expectedProvider) {
    return { state: "mismatch", verifiedBouts: empty() };
  }
  const seen = new Map(current.bouts.map((b) => [b.id, b]));
  if (observation.bouts.some((b) => {
    const original = seen.get(b.bout_id);
    return !original || original.result !== null ||
      original.a_id !== b.a.fighter_id || original.b_id !== b.b.fighter_id ||
      !original.a_id || !original.b_id;
  })) {
    return { state: "mismatch", verifiedBouts: empty() };
  }
  // Contradictory simultaneous active fights cannot be picked arbitrarily.
  // Reject the entire update to avoid an invented "current" bout.
  if (observation.bouts.filter((bout) => bout.status === "in_progress" || bout.status === "round" || bout.status === "break").length > 1) {
    return { state: "mismatch", verifiedBouts: empty() };
  }
  const received = plausibleTime(observation.received_at, now);
  const observed = plausibleTime(observation.observed_at, now);
  if (received === null || observed === null || observed > received ||
      now - observed > LIVE_TTL_MS || now - received > LIVE_TTL_MS) {
    return { state: "stale", verifiedBouts: empty() };
  }
  if (!observation.official) return { state: "unofficial", verifiedBouts: empty() };
  const verifiedBouts = new Map(observation.bouts.map((b) => [b.bout_id, b]));
  return { state: "fresh", verifiedBouts };
}

export function acceptLiveSequence(current: LiveEvent | null, incoming: LiveEvent): boolean {
  return !current || (
    current.event_id === incoming.event_id &&
    current.provider === incoming.provider &&
    incoming.sequence > current.sequence &&
    Date.parse(incoming.observed_at) >= Date.parse(current.observed_at)
  );
}

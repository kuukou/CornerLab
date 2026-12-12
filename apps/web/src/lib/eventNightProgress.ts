import type { Bout, FightEvent } from "@/data/schema";
import type { LiveBout } from "@/data/liveSchema";
import type { useLiveEvent } from "@/data/useLiveEvent";

type LiveState = ReturnType<typeof useLiveEvent>;
const running = (observation: LiveBout | undefined) =>
  observation?.status === "in_progress" || observation?.status === "round" || observation?.status === "break";

/**
 * The result tally is exclusively from the published event snapshot.
 * A provider's "final" observation is NOT an official result; only a fresh,
 * identity-verified observation may identify a running fight.
 */
export function eventNightProgress(event: FightEvent, live: LiveState) {
  const official = event.bouts.filter((bout) => bout.result !== null).length;
  const trusted = live.status === "live" && event.status === "upcoming";
  const runningBouts = trusted
    ? event.bouts.filter((bout) => !bout.result && running(live.bouts.get(bout.id)))
    : [];
  // Never follow one of multiple concurrently reported fights as "the current fight".
  const active = runningBouts.length === 1 ? runningBouts[0]! : null;
  return {
    total: event.bouts.length,
    official,
    withoutOfficialResult: event.bouts.length - official,
    active,
    trusted,
  };
}

export function boutNightLabel(bout: Bout, observation: LiveBout | undefined, trusted: boolean): string {
  if (bout.result) return "Resultado publicado";
  if (!trusted || !observation) return "Card anunciado";
  if (running(observation)) return "AO VIVO";
  if (observation.status === "final") return "Fim observado · sem resultado oficial";
  return "Card anunciado";
}

import { useEffect, useMemo, useState } from "react";
import type { FightEvent } from "./schema";
import type { LiveBout, LiveEvent } from "./liveSchema";
import { liveAvailability, liveEvent } from "./liveApi";
import { acceptLiveSequence, assessLiveEvent } from "@/lib/liveGuards";

const POLL_MS = 15_000;

type LiveState = {
  key: string;
  status: "checking" | "disabled" | "unavailable" | "ready" | "stale" | "unofficial" | "mismatch";
  observation: LiveEvent | null;
  provider: string | null;
};

export function useLiveEvent(event: FightEvent | null) {
  const key = event?.id ?? "";
  const eligible = event?.status === "upcoming";
  const [state, setState] = useState<LiveState>({
    key: "", status: "checking", observation: null, provider: null,
  });
  const [clockTick, setClockTick] = useState(0);

  useEffect(() => {
    if (!key || !eligible) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let latest: LiveEvent | null = null;
    let inFlight = false;
    setState({ key, status: "checking", observation: null, provider: null });

    // The mode file is always fetched first. Disabled mode makes NO live-feed
    // requests and schedules NO polling. This is the default deployment.
    liveAvailability().then((availability) => {
      if (cancelled) return;
      if (availability.mode === "disabled") {
        setState({ key, status: "disabled", observation: null, provider: null });
        return;
      }
      const provider = availability.provider;
      interval = setInterval(() => setClockTick((i) => i + 1), POLL_MS);
      const refresh = async () => {
        if (cancelled || inFlight) return;
        inFlight = true;
        try {
          const next = await liveEvent(key);
          if (cancelled) return;
          if (next.provider !== provider) {
            setState({ key, status: "mismatch", observation: null, provider });
          } else if (acceptLiveSequence(latest, next)) {
            latest = next;
            setState({ key, status: "ready", observation: next, provider });
          }
        } catch {
          if (!cancelled) setState({ key, status: "unavailable", observation: null, provider });
        } finally {
          inFlight = false;
          if (!cancelled) timer = setTimeout(refresh, POLL_MS);
        }
      };
      void refresh();
    }).catch(() => {
      if (!cancelled) setState({ key, status: "unavailable", observation: null, provider: null });
    });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (interval) clearInterval(interval);
    };
  }, [key, eligible]);

  // Tick forces expiry even when the network stalls, so last known numbers
  // cannot remain labelled live indefinitely.
  void clockTick;
  const assessment = useMemo(() => {
    if (!event || !eligible || state.key !== key || !state.observation || !state.provider) return null;
    return assessLiveEvent(event, state.observation, state.provider);
    // We intentionally recompute after the timed tick to expire stale data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, eligible, key, state, clockTick]);

  if (!event || !eligible) {
    return { status: "disabled" as const, bouts: new Map<string, LiveBout>(), provider: null };
  }
  const status = state.key === key ? state.status : "checking";
  const decided = assessment?.state === "fresh" ? "live" :
    assessment ? assessment.state : status;
  return {
    status: decided,
    bouts: assessment?.state === "fresh"
      ? assessment.verifiedBouts
      : new Map<string, LiveBout>(),
    provider: state.provider,
  };
}

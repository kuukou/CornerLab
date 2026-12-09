import { useEffect, useMemo, useState } from "react";
import type { FightEvent } from "./schema";
import type { LiveBout, LiveEvent } from "./liveSchema";
import { liveAvailability, liveEvent } from "./liveApi";
import { acceptLiveSequence, assessLiveEvent } from "@/lib/liveGuards";

const POLL_MS = 15_000;
const STATUS_MS = 60_000;

/** A page left open before the show must automatically discover an activated
 * provider. A disabled status is NOT a reason to stop watching availability.
 * The app never claims that live data exists until guards verify a real feed.
 */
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
    let statusTimer: ReturnType<typeof setTimeout> | undefined;
    let feedTimer: ReturnType<typeof setTimeout> | undefined;
    let expiryInterval: ReturnType<typeof setInterval> | undefined;
    let expectedProvider: string | null = null;
    let last: LiveEvent | null = null;
    let statusBusy = false;
    let feedBusy = false;

    const stopFeed = () => {
      if (feedTimer) clearTimeout(feedTimer);
      feedTimer = undefined;
      last = null;
    };
    const refreshFeed = async () => {
      if (cancelled || !expectedProvider || feedBusy) return;
      feedBusy = true;
      const provider = expectedProvider;
      try {
        const next = await liveEvent(key);
        if (cancelled || expectedProvider !== provider) return;
        if (next.provider !== provider) {
          setState({ key, status: "mismatch", observation: null, provider });
        } else if (acceptLiveSequence(last, next)) {
          last = next;
          setState({ key, status: "ready", observation: next, provider });
        }
      } catch {
        if (!cancelled && expectedProvider === provider) {
          setState({ key, status: "unavailable", observation: null, provider });
        }
      } finally {
        feedBusy = false;
        if (!cancelled && expectedProvider === provider) feedTimer = setTimeout(refreshFeed, POLL_MS);
      }
    };
    const refreshAvailability = async () => {
      if (cancelled || statusBusy) return;
      statusBusy = true;
      try {
        const availability = await liveAvailability();
        if (cancelled) return;
        if (availability.mode === "disabled") {
          expectedProvider = null;
          stopFeed();
          setState({ key, status: "disabled", observation: null, provider: null });
        } else if (availability.provider !== expectedProvider) {
          // Provider activation/change is picked up without reload or manual click.
          stopFeed();
          expectedProvider = availability.provider;
          setState({ key, status: "checking", observation: null, provider: expectedProvider });
          // A previous provider fetch may still be in flight. A retry timer
          // guarantees the new provider starts even if the immediate call is busy.
          feedTimer = setTimeout(refreshFeed, POLL_MS);
          void refreshFeed();
        }
      } catch {
        if (!cancelled) {
          expectedProvider = null;
          stopFeed();
          setState({ key, status: "unavailable", observation: null, provider: null });
        }
      } finally {
        statusBusy = false;
        if (!cancelled) statusTimer = setTimeout(refreshAvailability, STATUS_MS);
      }
    };
    // Immediate recovery when the browser regains internet or the user returns.
    const onResume = () => {
      if (document.visibilityState === "hidden" || cancelled) return;
      if (statusTimer) clearTimeout(statusTimer);
      statusTimer = undefined;
      void refreshAvailability();
    };
    expiryInterval = setInterval(() => setClockTick((tick) => tick + 1), POLL_MS);
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("online", onResume);
    void refreshAvailability();
    return () => {
      cancelled = true;
      if (statusTimer) clearTimeout(statusTimer);
      stopFeed();
      if (expiryInterval) clearInterval(expiryInterval);
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("online", onResume);
    };
  }, [key, eligible]);

  void clockTick;
  const assessment = useMemo(() => {
    if (!event || !eligible || state.key !== key || !state.observation || !state.provider) return null;
    return assessLiveEvent(event, state.observation, state.provider);
    // Recompute every tick to ensure a stalled feed loses its live badge.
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

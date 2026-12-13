import { useEffect, useState } from "react";
import { z } from "zod";
import { fetchEspnScoreboard } from "../../espn-scoreboard.js";
import type { Bout, FightEvent } from "./schema";
import { eventSchedule } from "./eventTiming";

/**
 * ESPN public scoreboard is an undocumented, supplementary source. It never
 * becomes an "official" CornerLab LiveEvent and never rewrites UFCStats data.
 */
const athlete = z.object({
  id: z.string().regex(/^\d{3,15}$/),
  name: z.string().min(1).max(110),
  record: z.string().regex(/^\d{1,3}-\d{1,3}-\d{1,3}$/).nullable().optional(),
  country: z.string().max(42).nullable().optional(),
}).strict();
const espnBout = z.object({
  id: z.string().regex(/^\d{3,15}$/),
  fighters: z.tuple([athlete, athlete]),
  state: z.enum(["scheduled", "walkouts", "live", "break", "final", "unknown"]),
  round: z.number().int().min(1).max(5).nullable(),
  clock: z.string().regex(/^[0-5]?\d:[0-5]\d$/).nullable(),
  detail: z.string().max(100),
  winner_id: z.string().regex(/^\d{3,15}$/).nullable(),
  division: z.string().max(55).nullable(),
  scheduled_rounds: z.union([z.literal(3), z.literal(5)]).nullable().optional(),
  broadcast: z.string().max(54).nullable().optional(),
  activity: z.array(z.string().max(48)).max(8).optional(),
}).strict();
const espnEvent = z.object({
  id: z.string().regex(/^\d{3,15}$/),
  name: z.string().min(1).max(130),
  short_name: z.string().max(50),
  date: z.string().datetime({ offset: true }),
  bouts: z.array(espnBout).max(45),
}).strict();
const scoreboard = z.object({
  schema_version: z.literal(1),
  source: z.literal("espn_scoreboard"),
  fetched_at: z.string().datetime({ offset: true }),
  source_updated_at: z.null(),
  events: z.array(espnEvent).max(5),
  delivery: z.enum(["edge", "direct", "mirror"]).optional(),
}).strict();

export type EspnBout = z.infer<typeof espnBout>;
export type EspnEvent = z.infer<typeof espnEvent>;
export type EspnScoreboard = z.infer<typeof scoreboard>;
export type EspnState = "outside_window" | "checking" | "ready" | "unavailable";
export type EspnDelivery = "edge" | "direct" | "mirror";
export type UseEspnLiveResult = {
  status: EspnState;
  event: EspnEvent | null;
  fetchedAt: string | null;
  delivery?: EspnDelivery | null;
};

/** Historical recap can use a retained event snapshot for seven days.
 * It remains explicitly provisional and separate from UFCStats results.
 */
export function parseEspnHistorySnapshot(raw: unknown, now = Date.now()): EspnScoreboard {
  const parsed = scoreboard.safeParse(raw);
  if (!parsed.success) throw new Error("Espelho histórico ESPN inválido");
  const fetched = Date.parse(parsed.data.fetched_at);
  const age = now - fetched;
  if (!Number.isFinite(fetched) || age < -30_000 || age > HISTORY_TTL) {
    throw new Error("Espelho histórico ESPN expirado");
  }
  return { ...parsed.data, delivery: "mirror" };
}

export async function fetchEspnHistorySnapshot(fetcher: typeof fetch = fetch): Promise<EspnScoreboard> {
  const response = await fetcher(MIRROR_URL, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    credentials: "omit",
  });
  if (!response.ok) throw new Error("Espelho histórico ESPN indisponível");
  const length = Number(response.headers.get("content-length") ?? "0");
  if (length > 250_000) throw new Error("Espelho histórico ESPN excede limite");
  const body = await response.text();
  if (body.length > 250_000) throw new Error("Espelho histórico ESPN excede limite");
  return parseEspnHistorySnapshot(JSON.parse(body));
}
const POLL_MS = 30_000;
const ERROR_MS = 90_000;
const LIVE_TTL = 90_000;
const MIRROR_TTL = 15 * 60_000;
const HISTORY_TTL = 7 * 24 * 60 * 60_000;
const MIRROR_URL = "https://raw.githubusercontent.com/kuukou/CornerLab/data/live/espn.json";
const TRANSPORT_PAUSE_MS = 5 * 60_000;
let edgeRetryAt = 0;
let directRetryAt = 0;

export function cleanFighterName(name: string) {
  return name.normalize("NFD").replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z\s]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Names only link to navigation when BOTH competitors are exact normalized
 * matches in a UNIQUE matchup. They are never used to merge numeric stats,
 * assign official outcomes, or silently fill missing CornerLab fighter IDs.
 */
export function matchEspnBout(bouts: readonly EspnBout[], bout: Bout): EspnBout | null {
  const expected = [cleanFighterName(bout.a_name), cleanFighterName(bout.b_name)].sort().join("|");
  const matches = bouts.filter((source) =>
    source.fighters.map((f) => cleanFighterName(f.name)).sort().join("|") === expected);
  return matches.length === 1 ? matches[0]! : null;
}

export function matchEspnEvent(events: readonly EspnEvent[], event: FightEvent): EspnEvent | null {
  const day = Date.parse(event.date + "T12:00:00Z");
  const matches = events.filter((current) =>
    cleanFighterName(current.name) === cleanFighterName(event.name) &&
    Math.abs(Date.parse(current.date) - day) <= 36 * 3_600_000);
  return matches.length === 1 ? matches[0]! : null;
}

export function isEspnFresh(fetchedAt: string, now = Date.now(), ttl = LIVE_TTL): boolean {
  const time = Date.parse(fetchedAt);
  return Number.isFinite(time) && now - time >= -30_000 && now - time <= ttl;
}
export function espnDeliveryLabel(delivery: EspnDelivery | null | undefined) {
  if (delivery === "mirror") return "ESPN · espelho periódico";
  if (delivery === "edge") return "ESPN · servidor";
  if (delivery === "direct") return "ESPN · consulta direta";
  return "ESPN";
}
export function espnCollectedAgo(fetchedAt: string | null, now = Date.now()): string {
  if (!fetchedAt) return "Sem coleta";
  const elapsed = Math.max(0, Math.floor((now - Date.parse(fetchedAt)) / 60_000));
  return elapsed < 1 ? "Coletado há menos de 1 min" :
    elapsed === 1 ? "Coletado há 1 min" : "Coletado há " + elapsed + " min";
}

export function inEspnWindow(event: FightEvent | null, now = Date.now()) {
  if (!event || event.status !== "upcoming" || !event.date || !/^\d{4}-\d{2}-\d{2}$/.test(event.date)) return false;
  const announced = eventSchedule(event.name, event.date);
  const start = Date.parse(announced?.eventStartUtc ?? event.date + "T18:00:00Z");
  return Number.isFinite(start) && now >= start - 36 * 3_600_000 && now <= start + 24 * 3_600_000;
}

/**
 * The edge function remains the preferred transport. Some CDN/WAF paths block
 * server-origin requests to ESPN, even when ESPN explicitly permits browser
 * CORS (Access-Control-Allow-Origin: *). On edge outage, read the exact same
 * public scoreboard from the browser, sanitize with our shared pure adapter
 * and validate the minimized schema before displaying any status.
 */
export async function fetchScoreboardWithFallback(
  edgeLoader: () => Promise<unknown>,
  browserLoader: () => Promise<unknown>,
  mirrorLoader?: () => Promise<unknown>,
): Promise<EspnScoreboard> {
  const sources: { label: EspnDelivery; load: () => Promise<unknown> }[] = [
    { label: "edge", load: edgeLoader },
    { label: "direct", load: browserLoader },
  ];
  if (mirrorLoader) sources.push({ label: "mirror", load: mirrorLoader });
  for (const source of sources) {
    try {
      const parsed = scoreboard.safeParse(await source.load());
      if (!parsed.success) continue;
      const ttl = source.label === "mirror" ? MIRROR_TTL : LIVE_TTL;
      if (!isEspnFresh(parsed.data.fetched_at, Date.now(), ttl)) continue;
      return { ...parsed.data, delivery: source.label };
    } catch { // An unavailable source must never suppress a valid fallback.
    }
  }
  throw new Error("Nenhum placar ESPN recente disponível");
}

let shared: { promise: Promise<EspnScoreboard>; started: number } | null = null;
/** Coalesces concurrent requests from spotlight and Event Center within a tab. */
async function requestScoreboard(): Promise<EspnScoreboard> {
  const started = Date.now();
  if (shared && started - shared.started < 15_000) return shared.promise;
  const edgeLoader = async () => {
    if (Date.now() < edgeRetryAt) throw new Error("Edge in cooldown");
    const response = await fetch(import.meta.env.BASE_URL + "api/live/espn", {
      cache: "no-store", headers: { Accept: "application/json" },
    });
    if (!response.ok || !(response.headers.get("content-type") ?? "").includes("json")) {
      edgeRetryAt = Date.now() + TRANSPORT_PAUSE_MS;
      throw new Error("ESPN indisponível");
    }
    const length = Number(response.headers.get("content-length") ?? "0");
    if (length > 250_000) throw new Error("Placar excede limite");
    const body = await response.text();
    if (body.length > 250_000) throw new Error("Placar excede limite");
    return JSON.parse(body) as unknown;
  };
  const directLoader = async () => {
    if (Date.now() < directRetryAt) throw new Error("Direct ESPN in cooldown");
    try {
      return await fetchEspnScoreboard();
    } catch (error) {
      directRetryAt = Date.now() + TRANSPORT_PAUSE_MS;
      throw error;
    }
  };
  const mirrorLoader = async () => {
    const response = await fetch(MIRROR_URL + "?v=" + Math.floor(Date.now() / POLL_MS), {
      cache: "no-store",
      headers: { Accept: "application/json" },
      credentials: "omit",
    });
    // GitHub Raw can serve a .json snapshot as text/plain or octet-stream.
    // The URL is fixed, the body is capped and Zod validates every field.
    if (!response.ok) {
      throw new Error("Espelho UFC indisponível");
    }
    const body = await response.text();
    if (body.length > 250_000) throw new Error("Espelho muito grande");
    return JSON.parse(body) as unknown;
  };
  const promise = fetchScoreboardWithFallback(edgeLoader, directLoader, mirrorLoader);
  shared = { promise, started };
  promise.catch(() => { if (shared?.promise === promise) shared = null; });
  return promise;
}

export function useEspnLive(event: FightEvent | null): UseEspnLiveResult {
  const key = event?.id ?? "";
  const eligible = inEspnWindow(event);
  const [state, setState] = useState<{
    key: string;
    status: EspnState;
    value: EspnScoreboard | null;
  }>({ key: "", status: "checking", value: null });

  useEffect(() => {
    if (!event || !eligible) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    const poll = async () => {
      if (!active || busy) return;
      if (document.visibilityState === "hidden") {
        timer = setTimeout(poll, POLL_MS);
        return;
      }
      busy = true;
      let interval = POLL_MS;
      try {
        const value = await requestScoreboard();
        if (active) setState({
          key, value, status: matchEspnEvent(value.events, event) ? "ready" : "unavailable",
        });
      } catch {
        interval = ERROR_MS;
        if (active) setState({ key, status: "unavailable", value: null });
      } finally {
        busy = false;
        if (active) timer = setTimeout(poll, interval);
      }
    };
    const onResume = () => {
      if (document.visibilityState === "hidden" || !active) return;
      if (timer) clearTimeout(timer);
      void poll();
    };
    void poll();
    window.addEventListener("online", onResume);
    document.addEventListener("visibilitychange", onResume);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      window.removeEventListener("online", onResume);
      document.removeEventListener("visibilitychange", onResume);
    };
  }, [key, eligible, event]);

  const fresh = state.value && isEspnFresh(state.value.fetched_at, undefined,
    state.value.delivery === "mirror" ? MIRROR_TTL : LIVE_TTL);
  const selected = fresh && event ? matchEspnEvent(state.value!.events, event) : null;
  return {
    status: !eligible ? "outside_window" as const : state.key !== key ? "checking" as const :
      !fresh ? "unavailable" as const : state.status,
    event: selected,
    fetchedAt: fresh ? state.value!.fetched_at : null,
    delivery: fresh ? state.value!.delivery ?? null : null,
  };
}

export function espnStateLabel(bout: EspnBout) {
  if (bout.state === "walkouts") return "Entradas no octógono";
  if (bout.state === "break") return "Intervalo" + (bout.round ? " · R" + bout.round : "");
  if (bout.state === "live") {
    return "Em andamento" + (bout.round ? " · Round " + bout.round : "") +
      (bout.clock ? " · " + bout.clock : "");
  }
  if (bout.state === "final") return "Encerrada na ESPN";
  if (bout.state === "scheduled") return "Programada";
  return "Estado não informado";
}

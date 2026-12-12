import { z } from "zod";
import { withVerifiedNickname } from "./verifiedNicknames";
import {
  EventSchema,
  EventSummarySchema,
  FighterProfileSchema,
  FighterSummarySchema,
  ManifestSchema,
  type EventSummary,
  type FightEvent,
  type FighterProfile,
  type FighterSummary,
  type Manifest,
} from "./schema";

export class DataUnavailableError extends Error {
  constructor(public readonly path: string, public readonly status?: number) {
    super(`Dados indisponíveis: ${path}`);
  }
}

export class DataInvalidError extends Error {}

const cache = new Map<string, Promise<unknown>>();

async function load<T>(path: string, schema: z.ZodType<T>, refresh = false): Promise<T> {
  // Apenas caminhos internos e previsíveis são aceitos.
  if (!/^[a-z0-9/_-]+\.json$/.test(path)) throw new DataInvalidError(`caminho inválido: ${path}`);
  const hit = cache.get(path);
  if (hit && !refresh) return hit as Promise<T>;
  const promise = (async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}data/${path}`, {
      headers: { Accept: "application/json" },
      ...(refresh ? { cache: "no-store" as const } : {}),
    });
    if (!res.ok) throw new DataUnavailableError(path, res.status);
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("json")) throw new DataUnavailableError(path, res.status);
    const parsed = schema.safeParse(await res.json());
    if (!parsed.success) {
      throw new DataInvalidError(`snapshot fora do contrato em ${path}`);
    }
    return parsed.data;
  })();
  if (refresh) {
    // Revalidate against the published source without dropping a usable cache on error.
    const next = await promise;
    cache.set(path, Promise.resolve(next));
    return next;
  }
  cache.set(path, promise);
  promise.catch(() => {
    if (cache.get(path) === promise) cache.delete(path);
  });
  return promise;
}

export const api = {
  manifest: (): Promise<Manifest> => load("manifest.json", ManifestSchema),
  events: (): Promise<EventSummary[]> => load("events.json", z.array(EventSummarySchema)),
  event: (id: string): Promise<FightEvent> => {
    if (!/^[0-9a-f]{16}$/.test(id)) return Promise.reject(new DataUnavailableError(id, 404));
    return load(`events/${id}.json`, EventSchema);
  },
  refreshEvent: (id: string): Promise<FightEvent> => {
    if (!/^[0-9a-f]{16}$/.test(id)) return Promise.reject(new DataUnavailableError(id, 404));
    return load(`events/${id}.json`, EventSchema, true);
  },
  fighters: (): Promise<FighterSummary[]> => load("fighters/index.json", z.array(FighterSummarySchema)).then((fighters) => fighters.map(withVerifiedNickname)),
  fighter: (id: string): Promise<FighterProfile> => {
    if (!/^[0-9a-f]{16}$/.test(id)) return Promise.reject(new DataUnavailableError(id, 404));
    return load(`fighters/${id}.json`, FighterProfileSchema).then(withVerifiedNickname);
  },
};

import { LiveAvailabilitySchema, LiveEventSchema, type LiveAvailability, type LiveEvent } from "./liveSchema";

/**
 * Prefer same-origin Cloudflare Pages Functions gateway, which only enables a
 * contract-validated licensed provider. GitHub Pages/dev builds can fall
 * back to explicitly disabled static assets. Provider failures fail closed.
 */
async function getLiveJson(path: string): Promise<unknown> {
  const base = import.meta.env.BASE_URL;
  let response = await fetch(base + "api/live/" + path, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  // The static site does not run Cloudflare Functions. It falls back to
  // /live/status.json mode=disabled, never to cross-origin provider calls.
  if (response.status === 404 || (response.ok &&
      !(response.headers.get("content-type") ?? "").toLowerCase().includes("json"))) {
    response = await fetch(base + "live/" + path + ".json", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
  }
  if (!response.ok || !(response.headers.get("content-type") ?? "").toLowerCase().includes("json")) {
    throw new Error("Fonte ao vivo indisponível");
  }
  const length = Number(response.headers.get("content-length") ?? "0");
  if (length > 200_000) throw new Error("Resposta live excede limite");
  const body = await response.text();
  if (body.length > 200_000) throw new Error("Resposta live excede limite");
  try {
    return JSON.parse(body);
  } catch {
    throw new Error("JSON live inválido");
  }
}

export async function liveAvailability(): Promise<LiveAvailability> {
  const result = LiveAvailabilitySchema.safeParse(await getLiveJson("status"));
  if (!result.success) throw new Error("Configuração live inválida");
  return result.data;
}

export async function liveEvent(id: string): Promise<LiveEvent> {
  if (!/^[0-9a-f]{16}$/.test(id)) throw new Error("ID inválido");
  const result = LiveEventSchema.safeParse(await getLiveJson("events/" + id));
  if (!result.success) throw new Error("Observação live inválida");
  return result.data;
}

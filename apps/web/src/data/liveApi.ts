import { LiveAvailabilitySchema, LiveEventSchema, type LiveAvailability, type LiveEvent } from "./liveSchema";

async function getLiveJson(path: string): Promise<unknown> {
  // Paths are constructed entirely from validated literals and 16-char IDs.
  const response = await fetch(import.meta.env.BASE_URL + "live/" + path, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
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
  const result = LiveAvailabilitySchema.safeParse(await getLiveJson("status.json"));
  if (!result.success) throw new Error("Configuração live inválida");
  return result.data;
}

export async function liveEvent(id: string): Promise<LiveEvent> {
  if (!/^[0-9a-f]{16}$/.test(id)) throw new Error("ID inválido");
  const result = LiveEventSchema.safeParse(await getLiveJson("events/" + id + ".json"));
  if (!result.success) throw new Error("Observação live inválida");
  return result.data;
}

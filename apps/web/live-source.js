/**
 * Provider-neutral, licensed CornerLab Live gateway.
 * Only an operator-defined HTTPS origin is queried. Never expose bearer tokens,
 * accept arbitrary URLs, follow redirects or relay unvalidated source JSON.
 * No source is configured by default, so the live feed fails closed.
 */
export const disabled = Object.freeze({
  schema_version: 1, mode: "disabled", provider: null, updated_at: null,
});
const ID = /^[a-f0-9]{16}$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export { json as liveJson };

export function licensedConfig(env) {
  if (env?.CORNERLAB_LIVE_ENABLED !== "true" ||
      env?.CORNERLAB_LIVE_PERMISSION_CONFIRMED !== "true") return null;
  const host = env.CORNERLAB_LIVE_ALLOWED_HOST;
  const provider = env.CORNERLAB_LIVE_PROVIDER;
  const token = env.CORNERLAB_LIVE_SOURCE_TOKEN;
  if (typeof host !== "string" || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) ||
      typeof provider !== "string" || !/^[a-zA-Z0-9_-]{2,48}$/.test(provider) ||
      typeof token !== "string" || token.length < 16 || token.length > 1024 ||
      typeof env.CORNERLAB_LIVE_SOURCE_URL !== "string") return null;
  let base;
  try { base = new URL(env.CORNERLAB_LIVE_SOURCE_URL); } catch { return null; }
  if (base.protocol !== "https:" || base.hostname !== host || base.port ||
      base.username || base.password || base.search || base.hash) return null;
  return { base, provider, token };
}

export function goodStamp(value, now = Date.now()) {
  if (typeof value !== "string" || value.length > 40) return false;
  const stamp = Date.parse(value);
  return Number.isFinite(stamp) && stamp <= now + 30_000 && stamp >= now - 90_000;
}
function keysEqual(obj, keys) {
  return obj !== null && typeof obj === "object" && !Array.isArray(obj) &&
    Object.keys(obj).sort().join("|") === [...keys].sort().join("|");
}
function validCount(n) {
  return n === null || (Number.isInteger(n) && n >= 0 && n <= 9999);
}
function validCorner(obj) {
  return keysEqual(obj, ["fighter_id", "significant_strikes", "takedowns", "knockdowns", "submission_attempts"]) &&
    ID.test(obj.fighter_id) && ["significant_strikes", "takedowns", "knockdowns", "submission_attempts"].every((key) => validCount(obj[key]));
}
function validBout(b) {
  return keysEqual(b, ["bout_id", "a", "b", "status", "round", "clock", "result"]) &&
    ID.test(b.bout_id) && validCorner(b.a) && validCorner(b.b) &&
    b.a.fighter_id !== b.b.fighter_id &&
    ["scheduled", "in_progress", "round", "break", "final"].includes(b.status) &&
    (b.round === null || (Number.isInteger(b.round) && b.round >= 1 && b.round <= 5)) &&
    (b.status !== "in_progress" || (b.round === null && b.clock === null)) &&
    (b.status !== "round" || b.round !== null) &&
    (b.clock === null || (typeof b.clock === "string" && /^[0-5]?:[0-5][0-9]$/.test(b.clock))) &&
    (b.status === "round" || b.clock === null) &&
    (b.result === null || ["unofficial", "confirmed"].includes(b.result));
}
export function validAvailability(data, cfg) {
  return keysEqual(data, ["schema_version", "mode", "provider", "updated_at"]) &&
    data.schema_version === 1 && data.mode === "active" &&
    data.provider === cfg.provider && goodStamp(data.updated_at);
}
export function validEvent(data, id, cfg) {
  return keysEqual(data, ["schema_version", "event_id", "provider", "sequence", "observed_at", "received_at", "official", "bouts"]) &&
    data.schema_version === 1 && data.event_id === id &&
    data.provider === cfg.provider && Number.isSafeInteger(data.sequence) &&
    data.sequence >= 1 && data.official === true &&
    goodStamp(data.observed_at) && goodStamp(data.received_at) &&
    Date.parse(data.observed_at) <= Date.parse(data.received_at) &&
    Array.isArray(data.bouts) && data.bouts.length <= 40 &&
    data.bouts.every(validBout) &&
    new Set(data.bouts.map((b) => b.bout_id)).size === data.bouts.length &&
    data.bouts.filter((b) => ["in_progress", "round", "break"].includes(b.status)).length <= 1;
}

export async function fetchLicensed(cfg, path) {
  const url = new URL(cfg.base.href.replace(/\/$/, "") + "/" + path);
  if (url.origin !== cfg.base.origin) throw new Error("Invalid source origin");
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json", Authorization: "Bearer " + cfg.token },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok || !(response.headers.get("content-type") || "").toLowerCase().includes("json")) {
    throw new Error("Licensed source unavailable");
  }
  const max = 150_000;
  const len = Number(response.headers.get("content-length") || "0");
  if (!Number.isFinite(len) || len > max) throw new Error("Provider response too large");
  const raw = await response.text();
  if (raw.length > max) throw new Error("Provider response too large");
  return JSON.parse(raw);
}
export function liveId(value) {
  return typeof value === "string" && ID.test(value);
}

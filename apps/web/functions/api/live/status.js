import { disabled, licensedConfig, fetchLicensed, liveJson, validAvailability } from "../../../live-source.js";

export async function onRequestGet({ env }) {
  const cfg = licensedConfig(env);
  if (!cfg) return liveJson(disabled);
  try {
    const status = await fetchLicensed(cfg, "status.json");
    if (!validAvailability(status, cfg)) return liveJson({ error: "Licensed provider status invalid or stale" }, 503);
    return liveJson(status);
  } catch {
    return liveJson({ error: "Licensed provider unavailable" }, 503);
  }
}

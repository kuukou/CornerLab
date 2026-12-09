import { licensedConfig, fetchLicensed, liveJson, liveId, validEvent } from "../../../../live-source.js";

export async function onRequestGet({ env, params }) {
  const cfg = licensedConfig(env);
  if (!cfg) return liveJson({ error: "No authorized live provider connected" }, 503);
  const id = params?.id;
  if (!liveId(id)) return liveJson({ error: "Invalid event ID" }, 400);
  try {
    const observation = await fetchLicensed(cfg, "events/" + id + ".json");
    if (!validEvent(observation, id, cfg)) return liveJson({ error: "Licensed observation invalid or stale" }, 503);
    return liveJson(observation);
  } catch {
    return liveJson({ error: "Licensed observation unavailable" }, 503);
  }
}

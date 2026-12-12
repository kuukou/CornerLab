import { fetchEspnScoreboard } from "../../../espn-scoreboard.js";

const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "public, max-age=20, s-maxage=20",
};
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });

/**
 * Same-origin Cloudflare Pages Function. One edge-cached, minimized scoreboard
 * request serves many clients. This is separate from /api/live/status and its
 * licensed, ID-verified feed. No ESPN state is labelled an official result.
 * Set CORNERLAB_ESPN_DISABLED=true for an immediate kill switch.
 */
export async function onRequestGet({ request, env, waitUntil }) {
  if (env?.CORNERLAB_ESPN_DISABLED === "true") {
    return reply({ error: "ESPN scoreboard disabled" }, 503);
  }
  const cache = typeof caches === "undefined" ? null : caches.default;
  const key = new Request(new URL("/api/live/espn", request.url).href);
  try {
    const existing = cache ? await cache.match(key) : null;
    if (existing) return existing;
    const report = await fetchEspnScoreboard();
    const response = reply(report);
    if (cache && typeof waitUntil === "function") {
      waitUntil(cache.put(key, response.clone()));
    }
    return response;
  } catch {
    // A transient provider error never becomes a fake "AO VIVO" signal.
    return reply({ error: "ESPN scoreboard unavailable" }, 503);
  }
}

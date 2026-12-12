import { liveJson } from "../../../live-source.js";

/**
 * Cloudflare runtime credential preflight. Absolutely no request to API-Sports:
 * a public visitor must never spend the owner's 100-requests/day quota.
 * No key bytes, provider response, account identifiers or sports data leave
 * the server. This is NOT a proof of authentication, coverage or live rights.
 */
export async function onRequestGet({ env }) {
  const ready = typeof env?.APISPORTS_MMA_KEY === "string" &&
    env.APISPORTS_MMA_KEY.trim().length >= 12;
  return liveJson({
    schema_version: 1,
    provider: "api_sports_mma",
    credentials: ready ? "server_configured" : "not_configured",
    verification: "not_tested",
    current_ufc_live: "not_verified",
    publication: "disabled",
  });
}

/**
 * Offline/pure compatibility layer for API-Sports MMA -> CornerLab Live.
 * This module performs NO network calls and does not access secrets.
 *
 * It is NOT wired to production. A future trusted backend must prove:
 * (1) rights to publicly display the source, (2) authenticated origin,
 * (3) provider freshness (not merely a fresh HTTP response), and
 * (4) exact provider fight + both fighter IDs mapped to CornerLab IDs.
 *
 * API-Sports basic fight status does not prove round, clock or strikes.
 */
import { goodStamp, validEvent } from "./live-source.js";

const ID = /^[a-f0-9]{16}$/;
const statusOnly = Object.freeze({
  NS: "scheduled",
  LIVE: "in_progress",
  FT: "final",
});
const nullCorner = (fighterId) => ({
  fighter_id: fighterId,
  significant_strikes: null,
  takedowns: null,
  knockdowns: null,
  submission_attempts: null,
});
const validPositiveId = (id) => Number.isSafeInteger(id) && id > 0;

/**
 * @param {object} payload - Provider /fights response (never log/store raw).
 * @param {object} config - Verified evidence supplied by a trusted backend.
 * @returns {object} Strict CornerLab LiveEvent, status-only; no implied clock.
 */
export function adaptApiSportsMmaStatus(payload, config) {
  if (!config || config.permissionConfirmed !== true ||
      config.authenticatedOrigin !== true || config.providerTimestampVerified !== true) {
    throw new Error("API-Sports public display conditions not verified");
  }
  const { eventId, mappings, sequence, observedAt, receivedAt } = config;
  if (!ID.test(eventId) || !Number.isSafeInteger(sequence) || sequence < 1 ||
      !goodStamp(observedAt) || !goodStamp(receivedAt) ||
      Date.parse(observedAt) > Date.parse(receivedAt)) {
    throw new Error("Invalid event identity, sequence or provider freshness");
  }
  if (!payload || !Array.isArray(payload.response) ||
      ![undefined, null].includes(payload.errors) &&
      !(Array.isArray(payload.errors) && payload.errors.length === 0) &&
      !(typeof payload.errors === "object" && !Array.isArray(payload.errors) &&
        payload.errors && Object.keys(payload.errors).length === 0)) {
    throw new Error("Invalid provider response or reported error");
  }
  if (!Array.isArray(mappings) || mappings.length < 1 || mappings.length > 40 ||
      payload.response.length > 200) throw new Error("Invalid mapping or provider response size");

  const map = new Map();
  const cornerlabIds = new Set();
  for (const m of mappings) {
    if (!m || !validPositiveId(m.providerFightId) ||
        !validPositiveId(m.providerFirstId) || !validPositiveId(m.providerSecondId) ||
        m.providerFirstId === m.providerSecondId ||
        ![m.boutId, m.firstId, m.secondId].every((id) => typeof id === "string" && ID.test(id)) ||
        m.firstId === m.secondId || map.has(m.providerFightId) || cornerlabIds.has(m.boutId)) {
      throw new Error("Unverifiable or duplicate provider-to-CornerLab mapping");
    }
    map.set(m.providerFightId, m);
    cornerlabIds.add(m.boutId);
  }

  const seen = new Set();
  const bouts = [];
  for (const fight of payload.response) {
    const m = fight && map.get(fight.id);
    if (!m) continue;
    if (seen.has(fight.id)) throw new Error("Duplicate provider fight observation");
    seen.add(fight.id);
    const first = fight.fighters?.first?.id;
    const second = fight.fighters?.second?.id;
    if (first !== m.providerFirstId || second !== m.providerSecondId) {
      throw new Error("Provider fighter IDs mismatched or corners swapped");
    }
    // Do not infer meaning of IN, PF, EOR, WO, cancelled, unknown statuses.
    const code = fight.status?.short;
    if (!Object.hasOwn(statusOnly, code)) continue;
    bouts.push({
      bout_id: m.boutId,
      a: nullCorner(m.firstId),
      b: nullCorner(m.secondId),
      status: statusOnly[code],
      round: null,
      clock: null,
      result: null,
    });
  }
  if (bouts.length === 0) throw new Error("No verifiable mapped fight status");
  if (bouts.filter((b) => b.status === "in_progress").length > 1) {
    throw new Error("Contradictory simultaneous live fights");
  }
  const result = {
    schema_version: 1,
    event_id: eventId,
    provider: "api_sports_mma",
    sequence,
    observed_at: observedAt,
    received_at: receivedAt,
    official: true, // trusted provider and rights asserted explicitly above; NOT a fight result
    bouts,
  };
  if (!validEvent(result, eventId, { provider: "api_sports_mma" })) {
    throw new Error("Provider observation fails CornerLab Live strict contract");
  }
  return result;
}

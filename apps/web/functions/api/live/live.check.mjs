import test from "node:test";
import assert from "node:assert/strict";
import { licensedConfig, validAvailability, validEvent, liveId } from "../../../live-source.js";
import { adaptApiSportsMmaStatus } from "../../../api-sports-bridge.js";
import { onRequestGet as checkStatus } from "./status.js";
import { onRequestGet as checkEvent } from "./events/[id].js";

const id = "a".repeat(16);
const fidA = "b".repeat(16);
const fidB = "c".repeat(16);
const cfg = { provider: "licensed" };
const env = {
  CORNERLAB_LIVE_ENABLED: "true",
  CORNERLAB_LIVE_PERMISSION_CONFIRMED: "true",
  CORNERLAB_LIVE_ALLOWED_HOST: "licensed.example.org",
  CORNERLAB_LIVE_SOURCE_URL: "https://licensed.example.org/cornerlab",
  CORNERLAB_LIVE_SOURCE_TOKEN: "secure-test-token-only-never-production",
  CORNERLAB_LIVE_PROVIDER: "licensed",
};
const ts = () => new Date().toISOString();
const bout = () => ({
  bout_id: id,
  status: "round", round: 2, clock: "2:35", result: null,
  a: { fighter_id: fidA, significant_strikes: 18, takedowns: 1, knockdowns: 0, submission_attempts: null },
  b: { fighter_id: fidB, significant_strikes: 15, takedowns: 0, knockdowns: null, submission_attempts: 0 },
});

test("live gateway defaults to disabled with no upstream requests or credentials", async () => {
  assert.equal(licensedConfig({}), null);
  assert.equal(licensedConfig({ ...env, CORNERLAB_LIVE_PERMISSION_CONFIRMED: "false" }), null);
  const response = await checkStatus({ env: {} });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    schema_version: 1, mode: "disabled", provider: null, updated_at: null,
  });
  assert.equal((await checkEvent({ env: {}, params: { id } })).status, 503);
});

test("the configured upstream is HTTPS and host-pinned", () => {
  assert.equal(licensedConfig(env)?.provider, "licensed");
  for (const bad of [
    { ...env, CORNERLAB_LIVE_SOURCE_URL: "http://licensed.example.org/cornerlab" },
    { ...env, CORNERLAB_LIVE_SOURCE_URL: "https://elsewhere.example.com/data" },
    { ...env, CORNERLAB_LIVE_SOURCE_URL: "https://licensed.example.org:8080/data" },
    { ...env, CORNERLAB_LIVE_SOURCE_URL: "https://licensed.example.org/?secret=data" },
    { ...env, CORNERLAB_LIVE_SOURCE_TOKEN: "short" },
    { ...env, CORNERLAB_LIVE_ALLOWED_HOST: "localhost" },
  ]) assert.equal(licensedConfig(bad), null);
  assert.equal(liveId("../etc/passwd"), false);
});

test("the server accepts only fresh, explicit and provider-matched official observations", () => {
  const now = ts();
  const observation = {
    schema_version: 1, event_id: id, provider: "licensed", sequence: 1,
    official: true, observed_at: now, received_at: now, bouts: [bout()],
  };
  assert.equal(validEvent(observation, id, cfg), true);
  assert.equal(validEvent({ ...observation, official: false }, id, cfg), false);
  assert.equal(validEvent({ ...observation, provider: "other" }, id, cfg), false);
  assert.equal(validEvent({ ...observation, bouts: [bout(), bout()] }, id, cfg), false);
  assert.equal(validEvent({ ...observation, bouts: [{ ...bout(), clock: "javascript:alert(1)" }] }, id, cfg), false);
  assert.equal(validEvent({ ...observation, observed_at: "2000-01-01T00:00:00Z" }, id, cfg), false);
  assert.equal(validAvailability({schema_version:1, mode:"active", provider:"licensed", updated_at:now}, cfg), true);
  assert.equal(validAvailability({schema_version:1, mode:"active", provider:"other", updated_at:now}, cfg), false);
});

const mappedFights = () => ({ errors: [], response: [
  { id: 101, status: { short: "LIVE" }, fighters: { first: { id: 501 }, second: { id: 502 } } },
] });
const mapping = () => [{
  providerFightId: 101, providerFirstId: 501, providerSecondId: 502,
  boutId: id, firstId: fidA, secondId: fidB,
}];
const verifiedConfig = () => ({
  permissionConfirmed: true, authenticatedOrigin: true, providerTimestampVerified: true,
  eventId: id, mappings: mapping(), sequence: 7,
  observedAt: ts(), receivedAt: ts(),
});

test("API-Sports adapter requires explicit publication rights, authenticated origin and provider timestamp", () => {
  for (const gated of ["permissionConfirmed", "authenticatedOrigin", "providerTimestampVerified"]) {
    assert.throws(() => adaptApiSportsMmaStatus(mappedFights(), { ...verifiedConfig(), [gated]: false }));
  }
  assert.throws(() => adaptApiSportsMmaStatus(mappedFights(), {
    ...verifiedConfig(), observedAt: "2022-01-01T00:00:00Z",
  }));
  assert.throws(() => adaptApiSportsMmaStatus(mappedFights(), {
    ...verifiedConfig(), mappings: [],
  }));
});

test("API-Sports only represents verified LIVE status; never invents a round, clock, statistics or winner", () => {
  const report = adaptApiSportsMmaStatus(mappedFights(), verifiedConfig());
  assert.equal(report.official, true);
  assert.equal(report.bouts[0].status, "in_progress");
  assert.equal(report.bouts[0].round, null);
  assert.equal(report.bouts[0].clock, null);
  assert.equal(report.bouts[0].result, null);
  assert.equal(report.bouts[0].a.significant_strikes, null);
  assert.equal(report.bouts[0].b.takedowns, null);
  assert.equal(validEvent(report, id, { provider: "api_sports_mma" }), true);
});

test("API-Sports rejects swapped/missing fighters, duplicate fights and concurrent live claims", () => {
  const raw = mappedFights();
  for (const bad of [
    { ...raw, response: [{ ...raw.response[0], fighters: { first: { id: 502 }, second: { id: 501 } } }] },
    { ...raw, response: [{ ...raw.response[0], fighters: undefined }] },
    { ...raw, response: [raw.response[0], raw.response[0]] },
    { ...raw, errors: { plan: "not allowed" } },
  ]) assert.throws(() => adaptApiSportsMmaStatus(bad, verifiedConfig()));
  const mapped = mapping();
  mapped.push({ providerFightId: 102, providerFirstId: 503, providerSecondId: 504,
    boutId: "d".repeat(16), firstId: "e".repeat(16), secondId: "f".repeat(16) });
  assert.throws(() => adaptApiSportsMmaStatus({
    errors: [], response: [
      ...raw.response,
      { id: 102, status: { short: "LIVE" }, fighters: { first: { id: 503 }, second: { id: 504 } } },
    ],
  }, { ...verifiedConfig(), mappings: mapped }));
});

test("API-Sports status-only adapter fails closed for undocumented phases and never treats FT as a published winner", () => {
  const raw = mappedFights();
  assert.throws(() => adaptApiSportsMmaStatus({
    ...raw, response: [{ ...raw.response[0], status: { short: "IN" } }],
  }, verifiedConfig()));
  const report = adaptApiSportsMmaStatus({
    ...raw, response: [{ ...raw.response[0], status: { short: "FT" }, fighters: raw.response[0].fighters }],
  }, verifiedConfig());
  assert.equal(report.bouts[0].status, "final");
  assert.equal(report.bouts[0].result, null);
  assert.equal(report.bouts[0].round, null);
});

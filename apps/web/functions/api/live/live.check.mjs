import test from "node:test";
import assert from "node:assert/strict";
import { licensedConfig, validAvailability, validEvent, liveId } from "../../../live-source.js";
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

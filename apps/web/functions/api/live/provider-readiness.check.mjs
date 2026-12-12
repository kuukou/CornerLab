import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequestGet } from "./provider-readiness.js";

test("no Cloudflare key: safe readiness without any upstream call or a live badge", async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("Must not call API-Sports from public health endpoint"); };
  try {
    const response = await onRequestGet({ env: {} });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await response.json(), {
      schema_version: 1, provider: "api_sports_mma",
      credentials: "not_configured", verification: "not_tested",
      current_ufc_live: "not_verified", publication: "disabled",
    });
  } finally { globalThis.fetch = oldFetch; }
});

test("configured Cloudflare key is detected but its value and data are not revealed", async () => {
  const secret = "unit-test-secret-never-commit-real-value";
  const oldFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("Network should never be accessed"); };
  try {
    const response = await onRequestGet({ env: { APISPORTS_MMA_KEY: secret } });
    const body = await response.text();
    assert.equal(JSON.parse(body).credentials, "server_configured");
    assert.equal(JSON.parse(body).publication, "disabled");
    assert.equal(body.includes(secret), false);
    assert.equal(body.includes("LIVE"), false);
    assert.equal(response.headers.get("content-type")?.includes("json"), true);
  } finally { globalThis.fetch = oldFetch; }
});

test("production Pages Functions routing includes Live and preserves Firebase Auth", () => {
  const routes = JSON.parse(readFileSync(new URL("../../../public/_routes.json", import.meta.url), "utf8"));
  assert.equal(routes.version, 1);
  assert.deepEqual([...routes.include].sort(), ["/api/auth/*", "/api/live/*"]);
  assert.deepEqual(routes.exclude, []);
});

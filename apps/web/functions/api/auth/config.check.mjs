import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequestGet } from "./config.js";

const env = {
  CORNERLAB_FIREBASE_API_KEY: "AIza" + "A".repeat(35),
  FIREBASE_ADMIN_PRIVATE_KEY: "never-commit-service-account",
  CORNERLAB_PASSWORD_HASH: "legacy-password-hash",
  CORNERLAB_SESSION_KEY: "legacy-private-session",
  SUPABASE_SERVICE_ROLE_KEY: "legacy-role-key",
};

test("public account configuration fails closed when browser key is missing or invalid", async () => {
  for (const invalid of [{}, { ...env, CORNERLAB_FIREBASE_API_KEY: "invalid" }]) {
    const response = onRequestGet({ env: invalid });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { enabled: false });
  }
});

test("only publicly usable Firebase web identifiers are exposed", async () => {
  const response = onRequestGet({ env });
  assert.equal(response.headers.get("cache-control"), "no-store");
  const data = await response.json();
  assert.equal(data.enabled, true);
  assert.equal(data.firebaseConfig.apiKey, env.CORNERLAB_FIREBASE_API_KEY);
  assert.equal(data.firebaseConfig.projectId, "corner-lab-ca2ae");
  assert.deepEqual(Object.keys(data.firebaseConfig).sort(), ["apiKey", "appId", "authDomain", "projectId"]);
  for (const value of Object.values(env).slice(1)) assert.equal(JSON.stringify(data).includes(value), false);
});

test("HTML meta CSP and Cloudflare HTTP CSP allow the same Firebase endpoints", () => {
  const html = readFileSync(new URL("../../../index.html", import.meta.url), "utf8");
  const headers = readFileSync(new URL("../../../public/_headers", import.meta.url), "utf8");
  const htmlCsp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
  const headerCsp = headers.match(/^  Content-Security-Policy: (.+)$/m)?.[1];
  assert.ok(htmlCsp, "HTML meta CSP missing");
  assert.ok(headerCsp, "Cloudflare CSP missing");
  const comparable = headerCsp.replace("; frame-ancestors 'none'", "");
  assert.equal(htmlCsp, comparable, "A CSP do HTML pode bloquear domínios mesmo que o servidor permita");
  for (const endpoint of [
    "https://identitytoolkit.googleapis.com",
    "https://securetoken.googleapis.com",
    "https://www.googleapis.com",
  ]) {
    assert.ok(htmlCsp.includes(endpoint), "Firebase endpoint not allowed: " + endpoint);
  }
});

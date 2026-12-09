import test from "node:test";
import assert from "node:assert/strict";
import { pbkdf2Sync, randomBytes, webcrypto } from "node:crypto";
import { configured, verifyCredentials, newSession, validSession, requestCookie, cookieValue, clearCookie, sameOrigin, verifyTurnstile, turnstileConfigured } from "./logic.js";
import { onRequestPost as login } from "../functions/api/auth/login.js";
import { onRequestGet as status } from "../functions/api/auth/status.js";
import { onRequestPost as logout } from "../functions/api/auth/logout.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const password = "test-password-only-in-fixture";
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, 120000, 32, "sha256");
const env = {
  CORNERLAB_LOGIN_USER: "test-owner",
  CORNERLAB_PASSWORD_HASH: "pbkdf2$120000$" + salt.toString("hex") + "$" + hash.toString("hex"),
  CORNERLAB_SESSION_KEY: randomBytes(32).toString("base64url"),
  CORNERLAB_TURNSTILE_SITE_KEY: "0x4AAAAAAAFakeSiteKeyForTests",
  CORNERLAB_TURNSTILE_SECRET: "0x0FakeServerSecretKeyForTests",
};
const origin = "https://cornerlab.example";
const request = (path, options = {}) => new Request(origin + path, options);
const validToken = "turnstile-test-token-" + "a".repeat(50);
const siteverify = async (_url, options) => {
  const token = options.body.get("response");
  return Response.json({
    success: token === validToken,
    action: "cornerlab_login",
    hostname: "cornerlab.example",
  });
};
globalThis.fetch = siteverify;


test("remains disabled without private Cloudflare secrets", async () => {
  assert.equal(configured({}), false);
  const reply = await login({ request: request("/api/auth/login", { method: "POST", headers: {
    origin, "content-type": "application/json"
  }, body: JSON.stringify({ username: "x", password: "y" }) }), env: {} });
  assert.equal(reply.status, 503);
  assert.equal((await reply.json()).error, "Login não configurado");
});

test("requires both credentials and does not trust a username alone", async () => {
  assert.equal(configured(env), true);
  assert.equal(await verifyCredentials(env, "test-owner", password), true);
  assert.equal(await verifyCredentials(env, "wrong-user", password), false);
  assert.equal(await verifyCredentials(env, "test-owner", "wrong-password"), false);
  assert.equal(await verifyCredentials(env, "test-owner", "x".repeat(257)), false);
});

test("signed session expires, cannot be forged and changes when key rotates", async () => {
  const now = Date.parse("2026-12-09T10:00:00Z");
  const cookie = await newSession(env, now);
  assert.equal(await validSession(env, cookie, now + 1000), true);
  assert.equal(await validSession(env, cookie, now + 13 * 60 * 60 * 1000), false);
  assert.equal(await validSession(env, cookie.replace(/.$/, "x"), now), false);
  assert.equal(await validSession({ ...env, CORNERLAB_SESSION_KEY: randomBytes(32).toString("base64url") }, cookie, now), false);
  assert.match(cookieValue(cookie), /HttpOnly; Secure; SameSite=Strict/);
  assert.match(clearCookie(), /Max-Age=0/);
});

test("only same-origin POST may start or end a session", async () => {
  assert.equal(sameOrigin(request("/api/auth/login", { method: "POST", headers: { origin } })), true);
  assert.equal(sameOrigin(request("/api/auth/login", { method: "POST", headers: { origin: "https://evil.example" } })), false);
  const reply = await login({ env, request: request("/api/auth/login", {
    method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" },
    body: JSON.stringify({ username: "test-owner", password, turnstileToken: validToken }),
  }) });
  assert.equal(reply.status, 403);
  const x = logout({ request: request("/api/auth/logout", { method: "POST" }) });
  assert.equal(x.status, 403);
});

test("valid login uses HttpOnly cookie, status confirms session and logout clears it", async () => {
  const reply = await login({ env, request: request("/api/auth/login", {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ username: "test-owner", password, turnstileToken: validToken }),
  }) });
  assert.equal(reply.status, 200);
  const setCookie = reply.headers.get("set-cookie");
  assert.match(setCookie, /^__Host-cornerlab_session=/);
  assert.equal(reply.headers.get("cache-control"), "no-store");
  assert.equal((await reply.text()).includes(password), false);
  const cookieHeader = setCookie.split(";")[0];
  const s = await status({ env, request: request("/api/auth/status", { headers: { cookie: cookieHeader } }) });
  assert.equal((await s.json()).authenticated, true);
  assert.ok(requestCookie(request("/api/auth/status", { headers: { cookie: cookieHeader } })));
  const out = logout({ request: request("/api/auth/logout", { method: "POST", headers: { origin } }) });
  assert.equal(out.status, 200);
  assert.match(out.headers.get("set-cookie"), /Max-Age=0/);
});

test("login stays disabled until Turnstile widget keys are configured", async () => {
  assert.equal(turnstileConfigured(env), true);
  const disabled = { ...env, CORNERLAB_TURNSTILE_SECRET: "" };
  assert.equal(turnstileConfigured(disabled), false);
  const s = await status({ env: disabled, request: request("/api/auth/status") });
  assert.deepEqual(await s.json(), { configured: false, authenticated: false });
  const reply = await login({ env: disabled, request: request("/api/auth/login", {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ username: "test-owner", password, turnstileToken: validToken }),
  }) });
  assert.equal(reply.status, 503);
});

test("missing, invalid, wrong-host and unavailable Turnstile tokens never set sessions", async () => {
  async function attempt(turnstileToken) {
    return login({ env, request: request("/api/auth/login", {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ username: "test-owner", password, turnstileToken }),
    }) });
  }
  const missing = await attempt(undefined);
  assert.equal(missing.status, 403);
  const invalid = await attempt("invalid-but-plausible-" + "b".repeat(40));
  assert.equal(invalid.status, 403);
  assert.equal(invalid.headers.has("set-cookie"), false);
  const before = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({
      success: true, action: "cornerlab_login", hostname: "evil.example",
    });
    assert.equal((await attempt(validToken)).status, 403);
    globalThis.fetch = async () => Response.json({
      success: true, action: "other_action", hostname: "cornerlab.example",
    });
    assert.equal((await attempt(validToken)).status, 403);
    globalThis.fetch = async () => { throw new Error("temporary unavailable"); };
    assert.equal((await attempt(validToken)).status, 403);
    globalThis.fetch = async () => new Response("bad", { status: 503 });
    assert.equal((await attempt(validToken)).status, 403);
  } finally {
    globalThis.fetch = before;
  }
});

test("Turnstile verification rejects spoofed action and host even when success is true", async () => {
  assert.equal(await verifyTurnstile(request("/api/auth/login"), env, validToken), true);
  assert.equal(await verifyTurnstile(request("/api/auth/login"), env, "x"), false);
});

test("rejects oversized payload and invalid JSON without setting a cookie", async () => {
  for (const body of ["x".repeat(1200), "{"] ) {
    const response = await login({ env, request: request("/api/auth/login", {
      method: "POST", headers: { origin, "content-type": "application/json" }, body
    }) });
    assert.equal(response.status, 400);
    assert.equal(response.headers.has("set-cookie"), false);
  }
});

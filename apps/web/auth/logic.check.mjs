import test from "node:test";
import assert from "node:assert/strict";
import { pbkdf2Sync, randomBytes, webcrypto } from "node:crypto";
import { configured, verifyCredentials, newSession, validSession, requestCookie, cookieValue, clearCookie, sameOrigin } from "./logic.js";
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
};
const origin = "https://cornerlab.example";
const request = (path, options = {}) => new Request(origin + path, options);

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
    body: JSON.stringify({ username: "test-owner", password }),
  }) });
  assert.equal(reply.status, 403);
  const x = logout({ request: request("/api/auth/logout", { method: "POST" }) });
  assert.equal(x.status, 403);
});

test("valid login uses HttpOnly cookie, status confirms session and logout clears it", async () => {
  const reply = await login({ env, request: request("/api/auth/login", {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ username: "test-owner", password }),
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

test("rejects oversized payload and invalid JSON without setting a cookie", async () => {
  for (const body of ["x".repeat(1200), "{"] ) {
    const response = await login({ env, request: request("/api/auth/login", {
      method: "POST", headers: { origin, "content-type": "application/json" }, body
    }) });
    assert.equal(response.status, 400);
    assert.equal(response.headers.has("set-cookie"), false);
  }
});

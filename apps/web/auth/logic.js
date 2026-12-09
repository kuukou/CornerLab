/** Single-owner session helpers, Cloudflare Web Crypto only. Never bundled into Vite's src/. */
const encoder = new TextEncoder();
const COOKIE = "__Host-cornerlab_session";
const ttlSeconds = 12 * 60 * 60;
const hexBytes = (hex) => new Uint8Array(hex.match(/../g).map((n) => parseInt(n, 16)));
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const fromB64 = (value) => {
  if (!/^[A-Za-z0-9_-]{40,120}$/.test(value)) throw new Error("invalid key");
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded + "=".repeat((4 - padded.length % 4) % 4)), (c) => c.charCodeAt(0));
};
const equal = (a, b) => {
  if (a.length !== b.length) return false;
  let delta = 0;
  for (let i = 0; i < a.length; i++) delta |= a[i] ^ b[i];
  return delta === 0;
};
export const configured = (env) => typeof env?.CORNERLAB_LOGIN_USER === "string" &&
  /^[a-zA-Z0-9_.-]{3,40}$/.test(env.CORNERLAB_LOGIN_USER) &&
  typeof env.CORNERLAB_PASSWORD_HASH === "string" &&
  /^pbkdf2\$120000\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(env.CORNERLAB_PASSWORD_HASH) &&
  typeof env.CORNERLAB_SESSION_KEY === "string" && (() => {
    try { return fromB64(env.CORNERLAB_SESSION_KEY).length >= 32; } catch { return false; }
  })();

/** Requires both Turnstile values before enabling login. Site key is public; secret never leaves Workers. */
export const turnstileConfigured = (env) =>
  typeof env?.CORNERLAB_TURNSTILE_SITE_KEY === "string" &&
  /^[A-Za-z0-9_-]{12,100}$/.test(env.CORNERLAB_TURNSTILE_SITE_KEY) &&
  typeof env?.CORNERLAB_TURNSTILE_SECRET === "string" &&
  /^[A-Za-z0-9_-]{12,150}$/.test(env.CORNERLAB_TURNSTILE_SECRET);

/** Server-side validation is mandatory. No successful check => no password verification. */
export async function verifyTurnstile(request, env, token) {
  if (!turnstileConfigured(env) || typeof token !== "string" ||
      token.length < 20 || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({
      secret: env.CORNERLAB_TURNSTILE_SECRET,
      response: token,
    });
    const reply = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!reply.ok) return false;
    const check = await reply.json();
    return check?.success === true &&
      check?.action === "cornerlab_login" &&
      check?.hostname === new URL(request.url).hostname;
  } catch {
    return false; // network or API trouble fails closed
  }
}

export async function verifyCredentials(env, username, password) {
  if (!configured(env) || typeof username !== "string" || typeof password !== "string" ||
      username.length > 80 || password.length > 256) return false;
  const [, iterations, salt, expected] = env.CORNERLAB_PASSWORD_HASH.split("$");
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexBytes(salt), iterations: Number(iterations) }, key, 256,
  ));
  return equal(derived, hexBytes(expected)) && username === env.CORNERLAB_LOGIN_USER;
}

async function signingKey(env) {
  return crypto.subtle.importKey("raw", fromB64(env.CORNERLAB_SESSION_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}
async function signature(env, payload) {
  const key = await signingKey(env);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload))));
}
export async function newSession(env, now = Date.now()) {
  const expiry = Math.floor(now / 1000) + ttlSeconds;
  const payload = "v1." + expiry;
  const mac = await signature(env, payload + "." + env.CORNERLAB_LOGIN_USER);
  return payload + "." + mac;
}
export async function validSession(env, cookie, now = Date.now()) {
  if (!configured(env) || typeof cookie !== "string") return false;
  const match = /^v1\.(\d{10,11})\.([a-zA-Z0-9_-]{43})$/.exec(cookie);
  if (!match) return false;
  const expiry = Number(match[1]);
  if (expiry < Math.floor(now / 1000) || expiry > Math.floor(now / 1000) + ttlSeconds) return false;
  const expected = await signature(env, "v1." + match[1] + "." + env.CORNERLAB_LOGIN_USER);
  return equal(encoder.encode(expected), encoder.encode(match[2]));
}
export function requestCookie(request) {
  const header = request.headers.get("cookie") ?? "";
  const item = header.split(";").map((x) => x.trim()).find((x) => x.startsWith(COOKIE + "="));
  return item?.slice(COOKIE.length + 1) ?? null;
}
export function cookieValue(value, maxAge = ttlSeconds) {
  return COOKIE + "=" + value + "; Path=/; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Strict";
}
export const clearCookie = () => cookieValue("", 0);
export function respond(data, status = 200, cookie) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (cookie !== undefined) headers["Set-Cookie"] = cookie;
  return new Response(JSON.stringify(data), { status, headers });
}
export function sameOrigin(request) {
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}
export async function smallJson(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  if (Number(request.headers.get("content-length") ?? 0) > 4096) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  let length = 0;
  const chunks = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const buf = new Uint8Array(length);
    let offset = 0;
    for (const part of chunks) { buf.set(part, offset); offset += part.byteLength; }
    const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buf));
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch { return null; }
}

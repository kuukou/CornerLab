import { configured, requestCookie, respond, turnstileConfigured, validSession } from "../../../auth/logic.js";

export async function onRequestGet({ request, env }) {
  if (!configured(env) || !turnstileConfigured(env)) return respond({ configured: false, authenticated: false });
  const authenticated = await validSession(env, requestCookie(request));
  return respond({ configured: true, authenticated, turnstileSiteKey: env.CORNERLAB_TURNSTILE_SITE_KEY, ...(authenticated ? { username: env.CORNERLAB_LOGIN_USER } : {}) });
}

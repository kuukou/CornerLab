import { configured, requestCookie, respond, validSession } from "../../../auth/logic.js";

export async function onRequestGet({ request, env }) {
  if (!configured(env)) return respond({ configured: false, authenticated: false });
  const authenticated = await validSession(env, requestCookie(request));
  return respond({ configured: true, authenticated, ...(authenticated ? { username: env.CORNERLAB_LOGIN_USER } : {}) });
}

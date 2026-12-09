import { configured, cookieValue, newSession, respond, sameOrigin, smallJson, turnstileConfigured, verifyCredentials, verifyTurnstile } from "../../../auth/logic.js";

export async function onRequestPost({ request, env }) {
  if (!configured(env) || !turnstileConfigured(env)) return respond({ error: "Login não configurado" }, 503);
  if (!sameOrigin(request)) return respond({ error: "Solicitação inválida" }, 403);
  const body = await smallJson(request);
  if (!body || typeof body.username !== "string" || typeof body.password !== "string") {
    return respond({ error: "Dados inválidos" }, 400);
  }
  if (!(await verifyTurnstile(request, env, body.turnstileToken))) {
    return respond({ error: "Verificação de segurança indisponível ou expirada" }, 403);
  }
  if (!(await verifyCredentials(env, body.username, body.password))) {
    return respond({ error: "Usuário ou senha incorretos" }, 401);
  }
  return respond({ authenticated: true, username: env.CORNERLAB_LOGIN_USER }, 200, cookieValue(await newSession(env)));
}
export function onRequestGet() {
  return respond({ error: "Método não permitido" }, 405);
}

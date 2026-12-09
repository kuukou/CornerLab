import { clearCookie, respond, sameOrigin } from "../../../auth/logic.js";

export function onRequestPost({ request }) {
  if (!sameOrigin(request)) return respond({ error: "Solicitação inválida" }, 403);
  return respond({ authenticated: false }, 200, clearCookie());
}

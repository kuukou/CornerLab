/**
 * Optional Firestore backup for authenticated users. Uses Firebase REST API and
 * short-lived Firebase ID token, so no Firestore JS SDK, admin key or database
 * access from Cloudflare is required. Security depends on deployed Firestore
 * rules (docs/account-sync.md). Never store the token or log URLs with keys.
 */
import { getAccountIdentity, type PublicAuthConfig } from "./firebaseAuth";
import { activeWatchlistUid } from "@/lib/watchlist";

const MAX = 100;
const VALID_ID = /^[a-f0-9]{16}$/;
function parseRemote(value: unknown): string[] {
  if (!value || typeof value !== "object" || !("fields" in value)) return [];
  const fields = value.fields;
  if (!fields || typeof fields !== "object" || !("watchlist" in fields)) return [];
  const watchlist = fields.watchlist;
  if (!watchlist || typeof watchlist !== "object" || !("arrayValue" in watchlist)) return [];
  const av = watchlist.arrayValue;
  if (!av || typeof av !== "object" || !("values" in av) || !Array.isArray(av.values)) return [];
  return [...new Set(av.values.slice(0, MAX).flatMap((item: unknown) =>
    item && typeof item === "object" && "stringValue" in item &&
    typeof item.stringValue === "string" && VALID_ID.test(item.stringValue) ? [item.stringValue] : [],
  ))].slice(0, MAX);
}
export type SyncOutcome = { total: number; imported: number; trimmed: boolean };
export async function syncAccountWatchlist(
  config: PublicAuthConfig,
  local: readonly string[],
  mergeLocal: (ids: readonly string[]) => { saved: number; total: number } | null,
): Promise<SyncOutcome> {
  const { uid, token } = await getAccountIdentity(config);
  if (activeWatchlistUid() !== uid) throw new Error("A conta ativa mudou. Sincronização cancelada.");
  const project = config.firebaseConfig.projectId;
  if (project !== "corner-lab-ca2ae") throw new Error("Projeto Firebase inesperado.");
  const url = "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(project) +
    "/databases/(default)/documents/users/" + encodeURIComponent(uid);
  const headers = { Authorization: "Bearer " + token };
  let remote: string[] = [];
  const res = await fetch(url, { headers, cache: "no-store" });
  if (res.status === 403 || res.status === 401) {
    throw new Error("Sincronização indisponível: confira as regras de acesso ao Firestore.");
  }
  if (res.status !== 404 && !res.ok) {
    throw new Error("Não foi possível consultar seu backup. Código HTTP " + res.status + ".");
  }
  if (res.ok) remote = parseRemote(await res.json());

  const items = [...new Set([...local, ...remote].filter((id) => VALID_ID.test(id)))];
  const trimmed = items.length > MAX;
  const merged = items.slice(0, MAX);
  // Upload before applying the remote list locally. On upload failure,
  // leave the user's existing browser favorites untouched.
  if (activeWatchlistUid() !== uid) throw new Error("A conta ativa mudou. Nenhum backup foi alterado.");
  const patch = await fetch(url + "?updateMask.fieldPaths=watchlist", {
    method: "PATCH",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: {
      watchlist: { arrayValue: { values: merged.map((id) => ({ stringValue: id })) } },
    } }),
  });
  if (!patch.ok) {
    throw new Error("Não foi possível salvar o backup. HTTP " + patch.status + ". Seus favoritos locais foram preservados.");
  }
  if (activeWatchlistUid() !== uid) throw new Error("A sessão mudou durante o backup. Os favoritos locais foram preservados.");
  const saved = mergeLocal(merged);
  if (!saved) throw new Error("Backup salvo na conta, mas o armazenamento local está indisponível.");
  return { total: merged.length, imported: saved.saved, trimmed };
}

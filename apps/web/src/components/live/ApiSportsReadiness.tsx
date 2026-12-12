import { useEffect, useState } from "react";
import { Link } from "react-router";

type Connection = "checking" | "configured" | "missing" | "unavailable";
type Readiness = {
  schema_version: 1;
  provider: "api_sports_mma";
  credentials: "server_configured" | "not_configured";
  verification: "not_tested";
  current_ufc_live: "not_verified";
  publication: "disabled";
};
function isReadiness(data: unknown): data is Readiness {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const item = data as Record<string, unknown>;
  return Object.keys(item).sort().join("|") ===
    ["schema_version", "provider", "credentials", "verification", "current_ufc_live", "publication"].sort().join("|") &&
    item.schema_version === 1 && item.provider === "api_sports_mma" &&
    ["server_configured", "not_configured"].includes(String(item.credentials)) &&
    item.verification === "not_tested" && item.current_ufc_live === "not_verified" &&
    item.publication === "disabled";
}

/**
 * A technical progress indicator, NOT a live feed or third-party statistics.
 * Queries only a local Cloudflare Function; never calls the provider and
 * never causes upstream API quota usage by the public.
 */
export function ApiSportsReadiness() {
  const [status, setStatus] = useState<Connection>("checking");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/live/provider-readiness", {
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    }).then(async (res) => {
      if (!res.ok || !(res.headers.get("content-type") ?? "").toLowerCase().includes("json")) {
        throw new Error("provider_readiness_unavailable");
      }
      const data: unknown = await res.json();
      if (!isReadiness(data)) throw new Error("provider_readiness_invalid");
      if (!controller.signal.aborted) {
        setStatus(data.credentials === "server_configured" ? "configured" : "missing");
      }
    }).catch(() => {
      if (!controller.signal.aborted) setStatus("unavailable");
    });
    return () => controller.abort();
  }, []);

  // GitHub Pages and static local previews have no Cloudflare Function.
  if (status === "unavailable") return null;

  return (
    <aside className="container-page mt-5" aria-label="Integração API-Sports MMA">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-line-soft bg-surface/65 px-4 py-3 text-xs">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="inline-flex items-center gap-2 font-bold text-text">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
            API-Sports MMA
          </span>
          <span className="text-muted" role="status">
            {status === "checking" ? "Conferindo configuração do servidor…" :
              status === "configured" ? "Credencial detectada no servidor · diagnóstico disponível em modo privado" :
              "Credencial não encontrada neste ambiente"}
          </span>
        </div>
        <Link to="/eventos?aba=resultados" className="font-semibold text-accent underline-offset-4 hover:underline">
          Explorar resultados verificados
        </Link>
        <p className="basis-full text-faint">
          Integração em avaliação. O plano gratuito tem restrições de temporada; a chave não confirma acesso ao UFC atual;
          nenhum resultado ou estatística desta API está sendo apresentado como ao vivo.
        </p>
      </div>
    </aside>
  );
}

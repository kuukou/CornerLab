import type { FightEvent } from "@/data/schema";
import { useLiveEvent } from "@/data/useLiveEvent";

/**
 * Live observations are separate from historical snapshots. Never infer a
 * fight is in progress solely from its estimated start time.
 */
export function LiveOverview({ event }: { event: FightEvent }) {
  const live = useLiveEvent(event);
  if (event.status !== "upcoming") return null;

  if (live.status !== "live") {
    return (
      <div className="mb-5 rounded-lg border border-line-soft bg-surface px-4 py-3 text-xs text-muted" role="status">
        <span className="font-semibold text-text">Acompanhamento do evento</span>
        <span className="ml-2">
          {live.status === "checking" ? "Verificando fonte em tempo real…" :
            live.status === "disabled" ? "Fonte ao vivo não conectada. Horários abaixo são estimativas, não placar ao vivo." :
            "Estatísticas ao vivo indisponíveis ou não verificadas. Nenhum dado será simulado."}
        </span>
      </div>
    );
  }

  const active = event.bouts
    .map((bout) => ({ bout, observation: live.bouts.get(bout.id) }))
    .filter((item) => item.observation && item.observation.status !== "scheduled");

  return (
    <div className="mb-5 rounded-lg border border-accent/40 bg-surface px-4 py-3 text-sm" role="status" aria-live="polite">
      <p className="font-semibold text-text">Observações ao vivo verificadas · {live.provider}</p>
      {active.length ? active.map(({ bout, observation }) => (
        <p className="mt-1 text-xs text-muted" key={bout.id}>
          {bout.a_name} × {bout.b_name} · {observation!.status === "round" ? `Round ${observation!.round ?? "—"}` :
            observation!.status === "break" ? "Intervalo" :
            observation!.status === "in_progress" ? "Em andamento · round não informado" :
            "Luta finalizada"}
          {observation!.status === "round" && observation!.clock ? ` · ${observation!.clock}` : ""}
          {observation!.result === "unofficial" ? " · resultado provisório" : ""}
        </p>
      )) : <p className="mt-1 text-xs text-muted">Fonte ativa, aguardando observações verificadas das lutas.</p>}
    </div>
  );
}

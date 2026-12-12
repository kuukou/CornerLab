import type { LiveBout } from "@/data/liveSchema";

const formatValue = (value: number | null) => value === null ? "—" : String(value);

/** Display trusted observations only; never overwrites signed bout results. */
export function LiveBoutInfo({ bout }: { bout: LiveBout }) {
  if (bout.status === "scheduled") return null;
  const state = bout.status === "in_progress" ? "Combate em andamento · round não informado"
    : bout.status === "round"
    ? "Round " + bout.round + (bout.clock ? " · " + bout.clock : "")
    : bout.status === "break" ? "Intervalo entre rounds"
      : "Aguardando resultado consolidado";
  return (
    <div className="mt-2 rounded-sm border border-line-soft bg-surface px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-text">{state}</span>
        {bout.status === "round" && <span className="text-muted">Relógio informado pela fonte</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-muted num">
        <span>Golpes significativos: {formatValue(bout.a.significant_strikes)} / {formatValue(bout.b.significant_strikes)}</span>
        <span>Quedas: {formatValue(bout.a.takedowns)} / {formatValue(bout.b.takedowns)}</span>
        <span>Knockdowns: {formatValue(bout.a.knockdowns)} / {formatValue(bout.b.knockdowns)}</span>
        <span>Tentativas de finalização: {formatValue(bout.a.submission_attempts)} / {formatValue(bout.b.submission_attempts)}</span>
      </div>
      {bout.status === "final" &&
        <p className="mt-2 text-faint">Sem alterar resultado oficial: aguarde consolidação no snapshot histórico.</p>}
    </div>
  );
}

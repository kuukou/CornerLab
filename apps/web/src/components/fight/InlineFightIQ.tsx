import { useId, useState } from "react";
import { Link } from "react-router";
import type { FighterProfile } from "@/data/schema";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { simulateMatchup } from "@/lib/matchupSimulator";
import { Icon } from "@/components/ui/Icon";

type InlineFightIQProps = {
  aId: string;
  bId: string;
  aName: string;
  bName: string;
  variant?: "hero" | "card" | "row";
};

/**
 * A small, on-demand view of the SAME Fight IQ index used by the full
 * comparison page. Opening one panel fetches just its two athletes; cards
 * never fetch every fighter eagerly or display guessed percentages.
 */
export function InlineFightIQ({ aId, bId, aName, bName, variant = "row" }: InlineFightIQProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="min-w-0" data-fight-iq-inline={variant}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${open ? "Ocultar" : "Ver"} simulação Fight IQ: ${aName} contra ${bName}`}
        onClick={() => setOpen((value) => !value)}
        className={"press inline-flex min-h-10 max-w-full items-center justify-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-3 text-xs font-bold text-text transition-colors hover:border-accent/60 hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (variant === "row" ? "sm:shrink-0" : "")}
      >
        <Icon name="chart" size={15} className="shrink-0 text-accent" />
        <span>{open ? "Ocultar simulação" : "Ver simulação"}</span>
        <Icon name="chevronDown" size={15} className={"shrink-0 transition-transform " + (open ? "rotate-180" : "")} />
      </button>
      {open && (
        <div id={panelId} className="mt-3 min-w-0 rounded-xl border border-line-soft bg-bg/60 p-3 sm:p-4">
          <LoadedSimulation aId={aId} bId={bId} aName={aName} bName={bName} />
        </div>
      )}
    </div>
  );
}

function LoadedSimulation({ aId, bId, aName, bName }: Omit<InlineFightIQProps, "variant">) {
  const pair = useData<[FighterProfile, FighterProfile]>(
    () => Promise.all([api.fighter(aId), api.fighter(bId)]),
    `inline-fight-iq-${aId}-${bId}`,
  );

  if (pair.status === "loading") {
    return <p role="status" className="text-xs text-muted">Carregando dados verificados dos atletas…</p>;
  }
  if (pair.status === "error") {
    return <p role="status" className="text-xs text-muted">Não foi possível carregar os perfis. Feche e reabra a simulação para tentar novamente.</p>;
  }

  const [a, b] = pair.data;
  if (a.id !== aId || b.id !== bId) {
    return <p role="status" className="text-xs text-muted">Os perfis retornados não correspondem a este confronto.</p>;
  }
  const result = simulateMatchup(a, b);
  if (!result) {
    return <p role="status" className="text-xs text-muted">Simulação indisponível: cada atleta precisa de pelo menos cinco lutas no UFC e cinco métricas de carreira comparáveis.</p>;
  }

  const careerSignals = result.signals.filter((signal) => signal.kind === "career");
  const strongest = [...result.signals]
    .filter((signal) => signal.leader !== null)
    .sort((left, right) => Math.abs(right.impact) - Math.abs(left.impact))
    .slice(0, 2);
  const leaderSet = new Set(result.signals.map((signal) => signal.leader).filter(Boolean));
  const reading = result.a === result.b
    ? "Equilíbrio nos indicadores"
    : leaderSet.size === 2 ? "Vantagens divididas" : "Predomínio de um atleta";
  const minimum = Math.min(...result.observations);

  return (
    <div role="status" aria-label={`Simulação Fight IQ: ${aName} contra ${bName}`} className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-accent">Resultado Fight IQ</p>
        <span className="text-[10px] text-faint">Índice experimental · não são odds</span>
      </div>
      <div className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold text-muted" title={a.name}>{a.name}</p>
          <p className="num mt-1 text-[clamp(1.35rem,2.8vw,2.15rem)] font-black leading-none text-text">{result.a.toFixed(1)}%</p>
        </div>
        <span className="pb-1 text-[10px] font-bold text-faint">VS</span>
        <div className="min-w-0 text-right">
          <p className="truncate text-[11px] font-semibold text-muted" title={b.name}>{b.name}</p>
          <p className="num mt-1 text-[clamp(1.35rem,2.8vw,2.15rem)] font-black leading-none text-text">{result.b.toFixed(1)}%</p>
        </div>
      </div>
      <div role="img" aria-label={`Índice: ${result.a.toFixed(1)}% para ${a.name} e ${result.b.toFixed(1)}% para ${b.name}`}
        className="mt-3 flex h-2 overflow-hidden rounded-full bg-side-b">
        <span className="h-full bg-side-a" style={{ width: result.a + "%" }} />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        <span>{reading}</span>
        <span className="num">{careerSignals.length}/7 métricas</span>
        <span className="num">Mín. {minimum} lutas UFC</span>
      </div>
      {strongest.length > 0 && (
        <div className="mt-3 border-t border-line-soft pt-3">
          <p className="text-[11px] font-bold text-text">Fatores com maior influência</p>
          <ul className="mt-2 grid gap-1.5">
            {strongest.map((signal) => (
              <li key={signal.key} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
                <span className="min-w-0 text-muted">{signal.label}: <span className="num text-text">{signal.aValue} × {signal.bValue}</span></span>
                <span className="font-semibold text-text">Favorece {signal.leader === "a" ? a.name : b.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <details className="group mt-3 border-t border-line-soft pt-2.5">
        <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-text hover:text-accent [&::-webkit-details-marker]:hidden">
          Ver todos os indicadores e critérios
          <Icon name="chevronDown" size={15} className="shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-2 space-y-3 text-[11px] leading-relaxed text-muted">
          <ul className="divide-y divide-line-soft">
            {result.signals.map((signal) => (
              <li key={signal.key} className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
                <span className="min-w-0 font-semibold text-text">{signal.label}{signal.kind === "recent" ? " · recente" : ""}</span>
                <span className="num text-right">{signal.aValue} × {signal.bValue} · peso {signal.weight.toLocaleString("pt-BR")}</span>
              </li>
            ))}
          </ul>
          <p>{result.metrics.length} indicadores utilizados · {a.name}: {result.observations[0]} lutas UFC · {b.name}: {result.observations[1]} lutas UFC.</p>
          <p>{result.recentIncluded
            ? "As cinco lutas mais recentes com resultado definido de cada atleta entraram no cálculo, com peso reduzido."
            : "O histórico recente ficou fora do cálculo por falta de cinco resultados conclusivos e datados para ambos."}</p>
          <p>Não consideramos força dos adversários, lesões ou estilos individuais. A escala foi revisada em lutas históricas. Os percentuais representam vantagem nos dados, não chance real de vitória, odds ou recomendação de aposta.</p>
          <Link to={`/comparar?a=${aId}&b=${bId}`}
            className="corner-action inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-bold text-text hover:border-accent/50">
            Abrir análise completa <Icon name="chevronRight" size={15} />
          </Link>
        </div>
      </details>
    </div>
  );
}

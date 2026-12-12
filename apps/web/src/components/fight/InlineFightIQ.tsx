import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Keep the comparison outside the card's grid cell, on every breakpoint.
  // Restore focus/scroll on close and prevent keyboard navigation behind the dialog.
  useEffect(() => {
    if (!open) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLButtonElement>("[data-close-fight-iq]")?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])',
      )).filter((node) => node.getClientRects().length > 0);
      if (!items.length) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = oldOverflow;
      triggerRef.current?.focus();
    };
  }, [open]);

  return (
    <div className="min-w-0" data-fight-iq-inline={variant}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Ver simulação Fight IQ: ${aName} contra ${bName}`}
        onClick={() => setOpen(true)}
        className={"press inline-flex min-h-10 max-w-full items-center justify-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-3 text-xs font-bold text-text transition-colors hover:border-accent/60 hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (variant === "row" ? "sm:shrink-0" : "")}
      >
        <Icon name="chart" size={15} className="shrink-0 text-accent" />
        <span>Ver simulação</span>
        <Icon name="chevronRight" size={15} className="shrink-0" />
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
          data-fight-iq-backdrop
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            ref={dialogRef}
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="flex max-h-[92dvh] w-full min-w-0 flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl outline-none sm:max-h-[85dvh] sm:max-w-[44rem] sm:rounded-2xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line-soft bg-surface px-4 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[.15em] text-accent">Fight IQ · Simulação</p>
                <h2 id={titleId} className="mt-1 break-words text-base font-black leading-tight text-text sm:text-xl">
                  {aName} <span className="text-faint">×</span> {bName}
                </h2>
                <p className="mt-1 text-xs text-muted">Indicadores históricos · índice experimental, não são odds</p>
              </div>
              <button type="button" data-close-fight-iq
                onClick={() => setOpen(false)}
                aria-label={`Fechar simulação Fight IQ: ${aName} contra ${bName}`}
                className="press inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line-soft text-muted hover:bg-hover hover:text-text focus-visible:outline-2 focus-visible:outline-accent">
                <Icon name="close" size={19} />
              </button>
            </div>
            <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
              <LoadedSimulation aId={aId} bId={bId} aName={aName} bName={bName} />
            </div>
          </div>
        </div>,
        document.body,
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
      <div className="mt-4 grid min-w-0 grid-cols-2 gap-3 sm:gap-5">
        <div className="min-w-0 rounded-xl border border-side-a/30 bg-side-a/5 p-3 sm:p-4">
          <p className="truncate text-xs font-semibold text-muted" title={a.name}>{a.name}</p>
          <p className="num mt-2 whitespace-nowrap text-[clamp(1.45rem,5vw,2.5rem)] font-black leading-none tracking-tight text-text">{result.a.toFixed(1)}%</p>
        </div>
        <div className="min-w-0 rounded-xl border border-side-b/30 bg-side-b/5 p-3 text-right sm:p-4">
          <p className="truncate text-xs font-semibold text-muted" title={b.name}>{b.name}</p>
          <p className="num mt-2 whitespace-nowrap text-[clamp(1.45rem,5vw,2.5rem)] font-black leading-none tracking-tight text-text">{result.b.toFixed(1)}%</p>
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

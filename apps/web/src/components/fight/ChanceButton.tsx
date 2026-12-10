import { useState } from "react";
import type { FighterProfile } from "@/data/schema";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { simulateMatchup } from "@/lib/matchupSimulator";

function ChanceDisplay({ a, b, current }: { a: FighterProfile; b: FighterProfile; current: ReturnType<typeof simulateMatchup> }) {
  const strongest = current?.signals.filter((signal) => signal.leader !== null).sort((left, right) => Math.abs(right.impact) - Math.abs(left.impact)).slice(0, 3) ?? [];
  const careerSignals = current?.signals.filter((signal) => signal.kind === "career") ?? [];
  const leaders = new Set(current?.signals.map((signal) => signal.leader).filter(Boolean));
  const reading = !current ? "" : current.a === current.b
    ? "Equilíbrio nos indicadores disponíveis"
    : leaders.size === 2 ? "Vantagens divididas entre os atletas"
    : "Indicadores favorecem predominantemente um atleta";
  const minimumSample = current ? Math.min(...current.observations) : 0;
  if (current === null) {
    return (
      <div className="corner-result mt-4 rounded-lg border border-line bg-raised/40 p-4" role="status">
        <p className="text-sm font-semibold">Ainda não dá para calcular este confronto.</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Precisamos de pelo menos cinco lutas no UFC por atleta e dados suficientes para comparar os dois.
        </p>
      </div>
    );
  }

  return (
    <div className="corner-result mt-4 rounded-xl border border-line bg-bg/55 p-4 sm:p-5" role="status" aria-live="polite">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent">Resultado da simulação</p>
        <span className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted">Fight IQ · escala revisada</span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3 sm:gap-5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold" title={a.name}>{a.name}</p>
          <p className="mt-1 text-[clamp(2rem,6vw,3.4rem)] font-extrabold leading-none tracking-tight num wdth-semi">{current.a.toFixed(1)}%</p>
        </div>
        <span aria-hidden="true" className="pb-1 text-xs font-bold uppercase tracking-widest text-faint">vs</span>
        <div className="min-w-0 text-right">
          <p className="truncate text-sm font-semibold" title={b.name}>{b.name}</p>
          <p className="mt-1 text-[clamp(2rem,6vw,3.4rem)] font-extrabold leading-none tracking-tight num wdth-semi">{current.b.toFixed(1)}%</p>
        </div>
      </div>
      <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-side-b" aria-label={`Comparação: ${current.a}% para ${a.name} e ${current.b}% para ${b.name}`}>
        <span className="corner-meter-fill h-full bg-side-a" style={{ width: current.a + "%" }} />
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-3" aria-label="Contexto do índice">
        <div className="rounded-lg border border-line-soft bg-surface/60 px-3 py-3">
          <p className="text-xs text-faint">Leitura dos dados</p>
          <p className="mt-1 text-sm font-semibold">{reading}</p>
        </div>
        <div className="rounded-lg border border-line-soft bg-surface/60 px-3 py-3">
          <p className="text-xs text-faint">Cobertura</p>
          <p className="mt-1 text-sm font-semibold num">{careerSignals.length}/7 métricas de carreira</p>
        </div>
        <div className="rounded-lg border border-line-soft bg-surface/60 px-3 py-3">
          <p className="text-xs text-faint">Amostra menor</p>
          <p className="mt-1 text-sm font-semibold num">{minimumSample} lutas UFC</p>
          {minimumSample < 10 && <p className="mt-1 text-xs text-muted">Amostra limitada</p>}
        </div>
      </div>
      <div className="mt-6 border-t border-line-soft pt-5">
        <h3 className="text-base font-bold">O que mais pesou?</h3>
        <p className="mt-1 text-sm text-muted">Os destaques abaixo tiveram maior influência no índice calculado.</p>
        {strongest.length > 0 ? (
          <ul className="mt-4 grid gap-2">
            {strongest.map((signal) => (
              <li key={signal.key} className="corner-result flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line-soft bg-surface px-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{signal.label}</p>
                  <p className="mt-0.5 text-xs text-muted num">{a.name}: {signal.aValue} · {b.name}: {signal.bValue}</p>
                </div>
                <span className={`rounded-md px-2 py-1 text-xs font-semibold ${signal.leader === "a" ? "bg-side-a-soft text-text" : "bg-side-b-soft text-text"}`}>
                  Favorece {signal.leader === "a" ? a.name : b.name}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-muted">Os indicadores disponíveis estão empatados.</p>}
        <details className="mt-4 rounded-lg border border-line-soft p-3">
          <summary className="cursor-pointer text-sm font-semibold">Ver todos os indicadores e pesos</summary>
          <div className="mt-3 grid gap-2">
            {current.signals.map((signal) => (
              <div key={signal.key} className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft py-2 text-xs">
                <span className="font-medium">{signal.label}{signal.kind === "recent" ? " · histórico recente" : ""}</span>
                <span className="num text-muted">{signal.aValue} × {signal.bValue} · peso {signal.weight.toLocaleString("pt-BR")}</span>
              </div>
            ))}
          </div>
        </details>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        {current.metrics.length} indicadores comparados · {a.name}: {current.observations[0]} lutas no UFC · {b.name}: {current.observations[1]} lutas no UFC.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        {current.recentIncluded
          ? "As últimas cinco lutas com resultado definido de cada atleta também entraram no cálculo, com peso reduzido."
          : "O histórico recente ficou fora do cálculo porque não há cinco resultados concluídos e datados para cada atleta."}
        {" "}Ainda não ajustamos a força dos adversários nem avaliamos lesões ou estilos individuais.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-faint">
        A escala foi ajustada usando lutas antigas e testada em confrontos posteriores.
        Os percentuais mostram vantagem nos dados, não a chance real de vitória. Não representam odds nem recomendação de aposta.
        <a className="ml-1 font-medium underline underline-offset-4 hover:text-text" href="/metodologia#probabilidades">Como funciona?</a>
      </p>
    </div>
  );
}

export function ChanceButton({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  const [result, setResult] = useState<ReturnType<typeof simulateMatchup> | undefined>(undefined);
  const current = result;
  return (
    <section className="mt-5 rounded-xl border border-line bg-surface/80 p-4 sm:p-5" aria-label="Simulador de confronto">
      <button type="button" onClick={() => setResult(simulateMatchup(a, b))}
        className="corner-action press inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-sm font-bold text-on-accent hover:bg-accent-strong">
        Analisar confronto
      </button>
      {current === undefined ? <p className="mt-2 text-xs text-muted">Compare o desempenho dos atletas e veja quem leva vantagem nos números.</p> : <ChanceDisplay a={a} b={b} current={current} /> }
    </section>
  );
}

function LazyChanceResult({ aId, bId }: { aId: string; bId: string }) {
  const pair = useData(() => Promise.all([api.fighter(aId), api.fighter(bId)]), `sim-${aId}-${bId}`);
  if (pair.status === "loading") return <p role="status" className="mt-3 text-xs text-muted">Calculando com os perfis publicados…</p>;
  if (pair.status === "error") return <p role="status" className="mt-3 text-xs text-muted">Dados indisponíveis. Não foi possível calcular.</p>;
  return <ChanceDisplay a={pair.data[0]} b={pair.data[1]} current={simulateMatchup(pair.data[0], pair.data[1])} />;
}

/** Lazy request: the click triggers profile fetch and rendering. */
export function HeroChanceButton({ aId, bId }: { aId: string; bId: string }) {
  const [open, setOpen] = useState(false);
  if (open) return <LazyChanceResult aId={aId} bId={bId} />;
  return <button type="button" onClick={() => setOpen(true)}
    className="corner-action press inline-flex min-h-11 items-center rounded-lg border border-accent bg-accent/10 px-5 text-sm font-bold text-text hover:bg-accent/20">
    Analisar confronto
  </button>;
}

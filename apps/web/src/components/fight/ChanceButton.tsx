import { useState } from "react";
import type { FighterProfile } from "@/data/schema";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { simulateMatchup } from "@/lib/matchupSimulator";

function ChanceDisplay({ a, b, current }: { a: FighterProfile; b: FighterProfile; current: ReturnType<typeof simulateMatchup> }) {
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
        <span className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted">Estimativa experimental</span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3 sm:gap-5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold" title={a.name}>{a.name}</p>
          <p className="mt-1 text-[clamp(2rem,6vw,3.4rem)] font-extrabold leading-none tracking-tight num wdth-semi">{current.a.toFixed(1)}<span className="text-xl text-muted">%</span></p>
        </div>
        <span aria-hidden="true" className="pb-1 text-xs font-bold uppercase tracking-widest text-faint">vs</span>
        <div className="min-w-0 text-right">
          <p className="truncate text-sm font-semibold" title={b.name}>{b.name}</p>
          <p className="mt-1 text-[clamp(2rem,6vw,3.4rem)] font-extrabold leading-none tracking-tight num wdth-semi">{current.b.toFixed(1)}<span className="text-xl text-muted">%</span></p>
        </div>
      </div>
      <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-side-b" aria-label={`Comparação: ${current.a}% para ${a.name} e ${current.b}% para ${b.name}`}>
        <span className="corner-meter-fill h-full bg-side-a" style={{ width: current.a + "%" }} />
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Com base em {current.metrics.length} indicadores de desempenho no UFC. {a.name}: {current.observations[0]} lutas; {b.name}: {current.observations[1]} lutas.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-faint">
        É uma comparação de desempenho, não uma previsão garantida de quem vai vencer.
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
        Simular chances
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
    Simular chances
  </button>;
}

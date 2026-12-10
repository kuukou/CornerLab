import { useState } from "react";
import type { FighterProfile } from "@/data/schema";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { simulateMatchup } from "@/lib/matchupSimulator";

function ChanceDisplay({ a, b, current }: { a: FighterProfile; b: FighterProfile; current: ReturnType<typeof simulateMatchup> }) {
  return (
    <div role="status" aria-live="polite" className="mt-4">
      {current === null ? <p className="text-sm text-muted">Dados insuficientes para simular: precisamos de pelo menos cinco lutas no UFC por atleta e cinco métricas comparáveis. Não substituímos dados ausentes por zero.</p> : <>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Simulação estatística · não calibrada</p>
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 flex-1 text-sm font-semibold">{a.name} <span className="block text-xl num">{current.a.toFixed(1)}%</span></span>
          <span className="text-xs text-faint">×</span>
          <span className="min-w-0 flex-1 text-right text-sm font-semibold">{b.name} <span className="block text-xl num">{current.b.toFixed(1)}%</span></span>
        </div>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-side-b" aria-label={`Índice comparativo: ${current.a}% para ${a.name} e ${current.b}% para ${b.name}`}>
          <span className="bg-side-a" style={{ width: current.a + "%" }} />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">Índice heurístico de vantagem relativa calculado agora com {current.metrics.length} métricas da carreira no UFC ({current.observations[0]} e {current.observations[1]} lutas). Não é probabilidade científica de vitória, odd ou previsão validada. Ainda falta backtesting e calibração.</p>
      </>}
    </div>
  );
}

export function ChanceButton({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  const [result, setResult] = useState<ReturnType<typeof simulateMatchup> | undefined>(undefined);
  const current = result;
  return (
    <section className="mt-5 rounded-lg border border-line bg-surface p-4" aria-label="Simulador de confronto">
      <button type="button" onClick={() => setResult(simulateMatchup(a, b))}
        className="press inline-flex min-h-11 items-center rounded-sm border border-accent px-4 text-sm font-semibold text-text hover:bg-hover">
        Simular chances
      </button>
      {current === undefined ? <p className="mt-2 text-xs text-muted">Clique para calcular um índice experimental com os números do UFCStats.</p> : <ChanceDisplay a={a} b={b} current={current} /> }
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
    className="press inline-flex min-h-11 items-center rounded-sm border border-accent px-5 text-sm font-bold text-text hover:bg-hover">
    Simular chances
  </button>;
}

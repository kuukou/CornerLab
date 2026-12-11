import { useState } from "react";
import type { FighterProfile } from "@/data/schema";
import { METRICS, edge, type MetricDef } from "@/lib/metrics";

export type MetricGroup = "striking" | "wrestling" | "finalizacoes";
export type PremiumMetric = {
  key: string;
  label: string;
  description: string;
  a: number | null;
  b: number | null;
  aText: string;
  bText: string;
  leader: "a" | "b" | null;
  aWidth: number;
  bWidth: number;
  available: boolean;
  higherIsBetter: boolean | null;
};

const GROUPS: { key: MetricGroup; title: string; summary: string; keys: string[] }[] = [
  { key: "striking", title: "Striking", summary: "Volume, precisão e defesa em pé", keys: ["slpm", "sapm", "acc", "sdef"] },
  { key: "wrestling", title: "Wrestling", summary: "Quedas e capacidade de defesa", keys: ["td", "tdacc", "tddef"] },
  { key: "finalizacoes", title: "Finalizações", summary: "Tentativas de finalização por 15 minutos", keys: ["sub"] },
];
const byKey = new Map<string, MetricDef>(METRICS.map((metric) => [metric.key, metric]));

/** Never turn missing measurements into zero or a fabricated score.
 * Bars compare the two fighters within the same metric, not across units.
 */
export function buildPremiumMetrics(a: FighterProfile, b: FighterProfile, group: MetricGroup): PremiumMetric[] {
  return (GROUPS.find((g) => g.key === group)?.keys ?? []).flatMap((key) => {
    const metric = byKey.get(key);
    if (!metric) return [];
    const av = metric.get(a), bv = metric.get(b);
    const validA = av !== null && Number.isFinite(av) && av >= 0;
    const validB = bv !== null && Number.isFinite(bv) && bv >= 0;
    const available = validA && validB;
    const max = available ? Math.max(av!, bv!) : 0;
    const width = (value: number | null): number => available && max > 0 ? 100 * value! / max : 0;
    return [{
      key,
      label: metric.short ?? metric.label,
      description: metric.description,
      a: validA ? av : null,
      b: validB ? bv : null,
      aText: validA ? metric.format(av) : "—",
      bText: validB ? metric.format(bv) : "—",
      leader: available ? edge(metric, av, bv) : null,
      aWidth: width(av),
      bWidth: width(bv),
      available,
      higherIsBetter: metric.higherIsBetter,
    }];
  });
}

export function PremiumComparison({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  const [group, setGroup] = useState<MetricGroup>("striking");
  const selected = GROUPS.find((item) => item.key === group)!;
  const rows = buildPremiumMetrics(a, b, group);
  const readable = rows.filter((row) => row.available);
  const advantageA = readable.filter((row) => row.leader === "a").length;
  const advantageB = readable.filter((row) => row.leader === "b").length;
  const smallSample = Math.min(a.derived.ufc_fights, b.derived.ufc_fights) < 5;

  return (
    <section className="mt-12 overflow-hidden rounded-2xl border border-line bg-surface" aria-labelledby="premium-title">
      <div className="border-b border-line-soft bg-raised/35 px-5 py-6 sm:px-7 sm:py-8">
        <p className="corner-eyebrow text-accent">CornerLab / Comparação</p>
        <h2 id="premium-title" className="corner-title mt-2 text-2xl font-extrabold sm:text-3xl">Raio-X do confronto</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Compare onde cada atleta se destaca. Os números são médias registradas no UFC, não chances de vitória.
        </p>
        <p className="mt-3 text-xs text-faint num">Amostra histórica: {a.derived.ufc_fights} lutas de {a.name} · {b.derived.ufc_fights} de {b.name}. A cobertura de cada média pode ser menor.</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold">
          <span className="inline-flex min-w-0 items-center gap-2 break-words"><span className="size-2.5 shrink-0 rounded-sm bg-side-a" />{a.name}</span>
          <span className="inline-flex min-w-0 items-center gap-2 break-words"><span className="size-2.5 shrink-0 rounded-sm bg-side-b" />{b.name}</span>
        </div>
      </div>
      <div className="px-4 py-5 sm:px-7 sm:py-7">
        <div role="group" aria-label="Categoria de estatísticas" className="flex flex-wrap gap-2">
          {GROUPS.map((item) => (
            <button key={item.key} type="button" aria-pressed={group === item.key}
              onClick={() => setGroup(item.key)}
              className={`press min-h-11 rounded-lg border px-4 text-sm font-semibold transition-colors ${group === item.key ? "border-accent/70 bg-raised text-text shadow-[inset_0_2px_0_var(--c-accent)]" : "border-line bg-bg text-muted hover:border-accent/50 hover:bg-hover hover:text-text"}`}>
              {item.title}
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">{selected.title}</h3>
            <p className="text-xs text-muted">{selected.summary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span><strong className="font-semibold text-text num">{readable.length}/{rows.length}</strong> métricas comparáveis</span>
            <span aria-hidden="true">·</span>
            <span><span className="font-semibold text-side-a num">{advantageA}</span> A / <span className="font-semibold text-side-b num">{advantageB}</span> B com melhor média</span>
          </div>
        </div>

        <div key={group} className="corner-premium-switch mt-4 grid gap-3">
          {rows.map((row) => (
            <article key={row.key} className="min-w-0 rounded-xl border border-line-soft bg-bg/45 px-3 py-4 sm:px-5">
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 sm:flex-nowrap sm:gap-3">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold leading-snug">{row.label}</h4>
                  <p className="mt-1 text-2xs font-medium text-faint">{row.higherIsBetter === false ? "Menor valor é melhor" : row.higherIsBetter === true ? "Maior valor é melhor" : "Sem direção de vantagem"}</p>
                </div>
                <span className="min-w-0 break-words text-xs font-medium text-muted sm:text-right">
                  {!row.available ? "Comparação indisponível" : row.leader === "a" ? "Melhor média: " + a.name : row.leader === "b" ? "Melhor média: " + b.name : "Mesma média"}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-5">
                <div className="min-w-0">
                  <p className={`num text-2xl font-extrabold leading-none ${row.leader === "b" ? "text-muted" : "text-text"}`}>{row.aText}</p>
                  <div className="mt-2 flex h-2.5 justify-end overflow-hidden rounded-full bg-raised">
                    {row.available && <span className="corner-premium-bar h-full rounded-full bg-side-a" style={{ width: row.aWidth + "%", transformOrigin: "right center" }} />}
                  </div>
                </div>
                <span aria-hidden="true" className="text-2xs font-bold uppercase text-faint">vs</span>
                <div className="min-w-0 text-right">
                  <p className={`num text-2xl font-extrabold leading-none ${row.leader === "a" ? "text-muted" : "text-text"}`}>{row.bText}</p>
                  <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-raised">
                    {row.available && <span className="corner-premium-bar h-full rounded-full bg-side-b" style={{ width: row.bWidth + "%", transformOrigin: "left center" }} />}
                  </div>
                </div>
              </div>
              <details className="mt-3 border-t border-line-soft pt-2 text-xs leading-relaxed text-muted">
                <summary className="inline-flex min-h-8 cursor-pointer items-center rounded-md font-semibold text-muted hover:text-text focus-visible:outline-offset-2">
                  Como interpretar esta métrica
                </summary>
                <p className="mt-1 max-w-3xl pb-1">{row.description}</p>
                {!row.available && <p className="pb-1">Um valor disponível é mostrado, mas nenhuma vantagem é atribuída sem dados válidos de ambos os atletas.</p>}
              </details>
            </article>
          ))}
        </div>
        <p className="mt-5 text-xs leading-relaxed text-muted">
          Barras relativas ao maior valor registrado em cada indicador, não a um valor máximo universal.
          A cor identifica o corner, não o favorito. Uma barra maior nem sempre indica melhor desempenho.
          {smallSample && " Pelo menos um atleta tem menos de cinco lutas no UFC; médias podem variar bastante."}
        </p>
      </div>
    </section>
  );
}

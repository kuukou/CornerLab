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
    const available = av !== null && bv !== null && Number.isFinite(av) && Number.isFinite(bv) && av >= 0 && bv >= 0;
    const max = available ? Math.max(av!, bv!) : 0;
    const width = (value: number | null): number => available && max > 0 ? 100 * value! / max : 0;
    return [{
      key,
      label: metric.short ?? metric.label,
      description: metric.description,
      a: available ? av : null,
      b: available ? bv : null,
      aText: available ? metric.format(av) : "—",
      bText: available ? metric.format(bv) : "—",
      leader: available ? edge(metric, av, bv) : null,
      aWidth: width(av),
      bWidth: width(bv),
      available,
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
              className={`press min-h-11 rounded-lg border px-4 text-sm font-semibold transition-colors ${group === item.key ? "border-accent bg-accent text-on-accent" : "border-line bg-bg text-muted hover:border-accent/50 hover:text-text"}`}>
              {item.title}
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">{selected.title}</h3>
            <p className="text-xs text-muted">{selected.summary}</p>
          </div>
          <p className="text-xs text-muted">Vantagens por indicador: <span className="font-semibold text-text">{advantageA} × {advantageB}</span></p>
        </div>

        <div key={group} className="corner-premium-switch mt-4 grid gap-3">
          {rows.map((row) => (
            <article key={row.key} className="rounded-xl border border-line-soft bg-bg/50 px-3 py-4 sm:px-5">
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 sm:flex-nowrap sm:gap-3">
                <h4 className="text-sm font-semibold leading-snug">{row.label}</h4>
                <span className="min-w-0 break-words text-xs font-medium text-muted sm:text-right">
                  {!row.available ? "Sem dados comparáveis" : row.leader === "a" ? "Vantagem: " + a.name : row.leader === "b" ? "Vantagem: " + b.name : "Equilíbrio"}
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
            </article>
          ))}
        </div>
        <p className="mt-5 text-xs leading-relaxed text-muted">
          As barras comparam valores da mesma estatística. Uma barra maior não significa a mesma vantagem em métricas diferentes.
          {smallSample && " Pelo menos um atleta tem menos de cinco lutas no UFC; médias podem variar bastante."}
        </p>
      </div>
    </section>
  );
}

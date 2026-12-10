import { Link } from "react-router";
import type { FighterProfile } from "@/data/schema";
import { EVOLUTION_METRICS, fighterEvolution, type EvolutionReport } from "@/lib/fighterEvolution";

function Side({ fighter, report, side }: { fighter: FighterProfile; report: EvolutionReport; side: "a" | "b" }) {
  return (
    <article className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <span className={`size-2.5 shrink-0 rounded-sm ${side === "a" ? "bg-side-a" : "bg-side-b"}`} />
        <h3 className="min-w-0 truncate text-sm font-bold" title={fighter.name}>{fighter.name}</h3>
      </div>
      {report.recent.length === 0 ? <p className="mt-4 text-sm text-muted">Sem resultados recentes com data.</p> : (
        <>
          <div className="mt-4 flex flex-wrap items-baseline gap-2">
            <strong className="num text-2xl font-extrabold">{report.outcomes.wins}V · {report.outcomes.losses}D</strong>
            <span className="text-xs text-muted">nas últimas {report.recent.length} lutas</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1" aria-label={`Sequência recente de ${fighter.name}, da mais antiga à mais recente`}>
            {report.recent.map((p) => (
              <span key={p.fightId} title={`${p.opponent} · ${p.date}`}
                className={`inline-flex size-8 items-center justify-center rounded-md border text-xs font-bold ${p.result === "win"
                  ? "border-positive/40 bg-positive/10 text-text"
                  : p.result === "loss" ? "border-accent/40 bg-accent/10 text-text"
                    : "border-line text-muted"}`}>
                {p.result === "win" ? "V" : p.result === "loss" ? "D" : p.result === "draw" ? "E" : "NC"}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            {report.streak ? `Sequência atual: ${report.streak.count} ${report.streak.result === "win" ? "vitória(s)" : "derrota(s)"}` : "Sem sequência decisiva atual."}
          </p>
          <div className="mt-4 border-t border-line-soft pt-3">
            <p className="text-xs font-semibold">Ritmo nas últimas 5 vs. 5 anteriores</p>
            {report.trends.length === 0 ? <p className="mt-2 text-xs text-muted">Amostra insuficiente para comparar os dois períodos.</p> : (
              <dl className="mt-3 grid gap-2">
                {report.trends.map((trend) => {
                  const def = EVOLUTION_METRICS.find((m) => m.value === trend.metric)!;
                  return <div key={trend.metric} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <dt className="text-muted">{def.short}</dt>
                    <dd className="num font-semibold">{trend.previousMean.toFixed(1).replace(".", ",")} → {trend.latestMean.toFixed(1).replace(".", ",")}</dd>
                  </div>;
                })}
              </dl>
            )}
          </div>
        </>
      )}
      <Link to={`/lutadores/${fighter.id}#evolucao`}
        className="mt-5 inline-flex min-h-10 items-center text-xs font-bold text-accent underline underline-offset-4">
        Ver evolução completa
      </Link>
    </article>
  );
}

/** Same evidence as the athlete pages, never fabricated head-to-head trends. */
export function FighterEvolutionCompare({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  const left = fighterEvolution(a);
  const right = fighterEvolution(b);
  return (
    <section className="mt-14" aria-labelledby="compare-evolution-heading">
      <div className="mb-5">
        <h2 id="compare-evolution-heading" className="corner-title text-2xl font-extrabold">Momento dos atletas</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
          Últimas cinco lutas e mudanças de volume dentro da trajetória de cada um.
          Os períodos são individuais; não indicam vantagem ou chance de vitória.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Side fighter={a} report={left} side="a" />
        <Side fighter={b} report={right} side="b" />
      </div>
    </section>
  );
}

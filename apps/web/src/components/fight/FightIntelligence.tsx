import type { FighterProfile } from "@/data/schema";
import { fmt } from "@/lib/format";
import { fightIntelligence, type FighterRecent } from "@/lib/fightIntelligence";
import { Link } from "react-router";

function RecentCard({ f, side, compact }: {
  f: FighterRecent;
  side: "a" | "b";
  compact: boolean;
}) {
  const r = f.results;
  return (
    <div className="min-w-0 border-t border-line-soft pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <span
            className={"size-2 shrink-0 rounded-[2px] " + (side === "a" ? "bg-side-a" : "bg-side-b")}
            aria-hidden="true"
          />
          <span className="truncate">{f.name}</span>
        </h4>
        <span className="text-xs text-faint num">n={r.total}/5</span>
      </div>
      {r.total === 0 ? (
        <p className="mt-2 text-sm text-muted">Sem resultados datados no histórico.</p>
      ) : (
        <p className="mt-2 text-sm text-muted">
          <strong className="font-semibold text-text num">{r.wins} V</strong>
          <span className="mx-2 text-faint">/</span>
          <span className="num">{r.losses} D</span>
          {(r.draws > 0 || r.noContests > 0) && (
            <span className="text-faint num">
              {r.draws > 0 ? " / " + r.draws + " E" : ""}
              {r.noContests > 0 ? " / " + r.noContests + " NC" : ""}
            </span>
          )}
          <span className="ml-2 text-xs text-faint">nas últimas {r.total} lutas datadas</span>
        </p>
      )}
      {f.windows.length > 0 && (
        <dl className="mt-3 space-y-2">
          {f.windows.slice(0, compact ? 1 : 2).map((w) => (
            <div key={w.key} className="grid gap-0.5">
              <dt className="text-xs text-muted">{w.label} por luta</dt>
              <dd className="text-xs text-faint">
                <strong className="font-semibold text-text num">{fmt.dec1(w.latestAverage)}</strong>
                {" nas últimas 3 "}
                <span className="num">({w.latestSample}/3)</span>
                {" vs. "}
                <span className="num">{fmt.dec1(w.previousAverage)}</span>
                {" nas 3 anteriores "}
                <span className="num">({w.previousSample}/3)</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {r.total > 0 && r.total < 5 && (
        <p className="mt-2 text-xs text-faint">Amostra histórica incompleta para a janela de cinco lutas.</p>
      )}
    </div>
  );
}

/**
 * Descriptive context for a bout or comparison. All evidence is derived
 * from existing published profiles, with no external API or new dependencies.
 */
export function FightIntelligence({ a, b, variant = "full" }: {
  a: FighterProfile;
  b: FighterProfile;
  variant?: "full" | "compact";
}) {
  const report = fightIntelligence(a, b);
  const compact = variant === "compact";
  const signals = compact ? report.signals.slice(0, 2) : report.signals;

  return (
    <section
      className={compact ? "mt-5 border-t border-line-soft pt-5" : "mt-12 border-b border-line-soft pb-10"}
      aria-label="Fight Intelligence — leitura estatística do confronto"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          {compact ? (
            <h3 className="text-base font-semibold tracking-tight">Fight Intelligence</h3>
          ) : (
            <h2 className="text-xl font-semibold tracking-tight wdth-semi">Fight Intelligence</h2>
          )}
          <p className="mt-1 text-sm text-muted">
            Diferenças observadas nas médias do UFC — <strong className="font-medium">não são previsão de vitória.</strong>
          </p>
        </div>
        {!compact && <span className="text-xs text-faint">Indicadores calculados</span>}
      </div>

      {report.enoughCareerSample && signals.length > 0 ? (
        <div className={"grid gap-3 " + (compact ? "sm:grid-cols-2" : "md:grid-cols-3")}>
          {signals.map((s) => (
            <article key={s.key} className="interactive-panel min-w-0 rounded-sm border border-line bg-surface p-4">
              <p className="text-2xs font-medium uppercase tracking-wide text-faint">
                {s.group === "striking" ? "Striking" : "Grappling"}
              </p>
              <h4 className="mt-1 text-sm font-semibold">{s.label}</h4>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line-soft pt-3">
                <div className="min-w-0">
                  <p className="truncate text-xs text-faint" title={a.name}>{a.name}</p>
                  <p className={"mt-1 text-lg font-semibold num " +
                    (s.side === "a" ? "text-text" : "text-muted")}>{s.aValue}</p>
                </div>
                <div className="min-w-0 text-right">
                  <p className="truncate text-xs text-faint" title={b.name}>{b.name}</p>
                  <p className={"mt-1 text-lg font-semibold num " +
                    (s.side === "b" ? "text-text" : "text-muted")}>{s.bValue}</p>
                </div>
              </div>
              <p className="mt-2 text-xs text-faint">
                Melhor média registrada: {s.side === "a" ? a.name : b.name}.
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-sm border border-dashed border-line p-4 text-sm text-muted">
          {report.enoughCareerSample
            ? "Não há indicadores comparáveis suficientes para destacar uma diferença."
            : "Para destacar diferenças de carreira, os dois atletas precisam ter pelo menos 5 lutas concluídas no UFC. As estatísticas brutas continuam disponíveis acima."}
        </p>
      )}

      <p className="mt-3 text-xs leading-relaxed text-faint">
        Amostra histórica: <span className="num">{report.a.ufcFights}</span> lutas de {a.name} e{" "}
        <span className="num">{report.b.ufcFights}</span> de {b.name}.
        As médias podem utilizar menos lutas quando há estatísticas incompletas.
      </p>

      <div className="mt-6">
        {compact ? (
          <h3 className="text-sm font-semibold">Recorte recente</h3>
        ) : (
          <h3 className="text-base font-semibold">Recorte recente</h3>
        )}
        <div className="mt-3 grid gap-x-7 gap-y-5 sm:grid-cols-2">
          <RecentCard f={report.a} side="a" compact={compact} />
          <RecentCard f={report.b} side="b" compact={compact} />
        </div>
        {!compact && (report.a.roundVolume.length > 0 || report.b.roundVolume.length > 0) && (
          <div className="mt-6">
            <h3 className="mb-2 text-base font-semibold">Golpes conectados por round</h3>
            <p className="mb-3 text-xs text-muted">
              Contagem média em até cinco lutas concluídas recentes com sequência de rounds verificada.
              Apenas rounds com pelo menos duas observações. Não são taxas por minuto.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {([report.a, report.b] as const).map((fighter, index) => (
                <div key={fighter.id} className="rounded-sm border border-line p-4">
                  <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <span className={"size-2 rounded-[2px] " + (index === 0 ? "bg-side-a" : "bg-side-b")} aria-hidden="true" />
                    {fighter.name}
                  </h4>
                  {fighter.roundVolume.length ? (
                    <dl className="space-y-2">
                      {fighter.roundVolume.map((entry) => (
                        <div key={entry.round} className="flex items-center justify-between gap-4 text-sm">
                          <dt className="text-muted">Round {entry.round} <span className="text-xs text-faint num">(n={entry.sample})</span></dt>
                          <dd className="font-semibold num">{fmt.dec1(entry.average)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : <p className="text-sm text-muted">Sem amostra verificada suficiente por round.</p>}
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="mt-3 text-xs leading-relaxed text-faint">
          Janelas de 3 + 3 lutas são exibidas somente com pelo menos 2 registros válidos em cada janela.
          São contagens por luta, não taxas por minuto: duração, adversários e categoria podem alterar a leitura.
          Não há ajuste por nível de oposição nem estimativa de favoritismo.
          {!compact && (
            <>
              {" "}<Link className="underline underline-offset-4 hover:text-text" to="/metodologia">
                Ver metodologia
              </Link>.
            </>
          )}
        </p>
      </div>
    </section>
  );
}

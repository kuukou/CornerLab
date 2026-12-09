import type { FighterProfile } from "@/data/schema";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { fmt } from "@/lib/format";
import { comparisonOpponentCandidates, comparisonOpponentRecords } from "@/lib/compareOpposition";
import { SectionHeader } from "@/components/ui/primitives";

function Side({ fighter, side }: { fighter: FighterProfile; side: "a" | "b" }) {
  const candidates = comparisonOpponentCandidates(fighter);
  const key = fighter.id + ":" + candidates.map((f) => f.fight_id + ":" + f.opponent_id).join(",");
  const data = useData(async () => {
    const results = await Promise.allSettled(candidates.map((fight) => api.fighter(fight.opponent_id!)));
    return comparisonOpponentRecords(candidates, results);
  }, key);

  return (
    <div className="min-w-0">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className={"size-2 shrink-0 rounded-[2px] " + (side === "a" ? "bg-side-a" : "bg-side-b")} aria-hidden="true" />
        {fighter.name}
      </h3>
      {candidates.length === 0 ? (
        <p className="text-sm text-muted">Sem adversários recentes com ID e data confirmados.</p>
      ) : data.status === "loading" ? (
        <p role="status" className="text-sm text-muted">Consultando históricos anteriores...</p>
      ) : data.status === "error" ? (
        <p className="text-sm text-muted">Histórico dos rivais indisponível.</p>
      ) : (
        <>
          {data.data.rows.length === 0 && <p className="text-sm text-muted">Nenhum histórico anterior pôde ser validado.</p>}
          <ul className="space-y-2">
            {data.data.rows.map((row) => (
              <li key={row.fightId} className="rounded-sm border border-line px-3 py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">{row.opponentName}</span>
                  <span className="text-xs text-faint num">{fmt.date(row.date)}</span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Cartel UFC do rival antes desta luta:{" "}
                  <strong className="font-semibold text-text num">{row.priorWins} V / {row.priorLosses} D</strong>
                  {(row.priorDraws > 0 || row.priorNoContests > 0) &&
                    <span className="num"> / {row.priorDraws} E / {row.priorNoContests} NC</span>}
                  <span className="ml-2 text-faint num">n={row.priorTotal}</span>
                </p>
              </li>
            ))}
          </ul>
          {data.data.unavailable > 0 && (
            <p className="mt-2 text-xs text-faint">
              {data.data.unavailable} histórico(s) sem validação nesta amostra.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** Optional historical context; never a prediction or a strength-of-schedule score. */
export function CompareOpposition({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  return (
    <section className="mt-14" aria-label="Histórico anterior dos adversários">
      <SectionHeader
        title="Contexto dos adversários"
        description="Cartel UFC dos últimos três rivais identificados de cada atleta, reconstruído antes da data de cada confronto."
      />
      <div className="grid gap-7 md:grid-cols-2">
        <Side fighter={a} side="a" />
        <Side fighter={b} side="b" />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-faint">
        Somente lutas UFC anteriores à data do encontro, sem resultados do mesmo dia ou posteriores.
        O recorte pode ser incompleto e não representa qualidade dos adversários, favoritismo ou previsão.
        Até seis perfis históricos adicionais são consultados apenas nesta comparação, usando o cache existente.
      </p>
    </section>
  );
}

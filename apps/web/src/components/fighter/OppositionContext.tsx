import { useMemo } from "react";
import { Link } from "react-router";
import { api } from "@/data/api";
import type { FighterProfile } from "@/data/schema";
import { useData } from "@/data/useData";
import { fmt } from "@/lib/format";
import {
  opponentBeforeFight, recentOpponents, summarizeFinishingRounds,
  type OpponentHistory,
} from "@/lib/oppositionContext";
import { SectionHeader } from "@/components/ui/primitives";

const MAX_OPPONENTS = 5;

function OpponentContext({ f }: { f: FighterProfile }) {
  const candidates = useMemo(() => recentOpponents(f, MAX_OPPONENTS), [f]);
  const signature = f.id + ":" + candidates.map((fight) => fight.fight_id).join(",");
  const data = useData(async () => {
    if (candidates.length === 0) return { rows: [] as OpponentHistory[], unavailable: 0 };
    const response = await Promise.allSettled(
      candidates.map((fight) => api.fighter(fight.opponent_id!)),
    );
    const rows = response.flatMap((outcome, i) => {
      if (outcome.status !== "fulfilled") return [];
      const record = opponentBeforeFight(candidates[i]!, outcome.value);
      return record ? [record] : [];
    });
    return { rows, unavailable: candidates.length - rows.length };
  }, signature);
  if (candidates.length === 0) return (
    <p className="text-sm text-muted">Não há oponentes recentes com ID confirmado e data para análise histórica.</p>
  );
  if (data.status === "loading") return (
    <p className="text-sm text-muted" role="status">Consultando até cinco históricos UFC anteriores...</p>
  );
  if (data.status === "error") return (
    <p className="text-sm text-muted">Históricos dos adversários indisponíveis no momento.</p>
  );
  if (data.data.rows.length === 0) return (
    <p className="text-sm text-muted">Não foi possível validar o histórico anterior desses adversários.</p>
  );
  return (
    <>
      <ol className="grid gap-3 lg:hidden" aria-label="Adversários recentes em cartões">
        {data.data.rows.map((row) => (
          <li key={row.fightId} className="corner-interactive-surface corner-surface min-w-0 rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Link to={"/lutadores/" + row.opponentId}
                className="min-w-0 break-words text-sm font-bold hover:text-accent">{row.opponentName}</Link>
              <span className="shrink-0 text-xs text-faint num">{fmt.date(row.date)}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-line-soft pt-3">
              <div>
                <p className="text-2xs text-faint">Resultado do atleta</p>
                <p className="mt-1 text-sm font-semibold text-text">
                  {row.outcome === "win" ? "Vitória" : row.outcome === "loss" ? "Derrota" :
                    row.outcome === "draw" ? "Empate" : "Sem resultado"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xs text-faint">Cartel UFC anterior do rival</p>
                <p className="mt-1 text-sm font-semibold num">{row.priorWins} V / {row.priorLosses} D</p>
                <p className="text-2xs text-faint num">Amostra: {row.priorTotal} lutas</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[39rem] text-sm">
          <caption className="sr-only">
            Resultados UFC dos adversários antes das lutas contra {f.name}
          </caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-faint">
              <th scope="col" className="py-3 pr-4 font-medium">Adversário</th>
              <th scope="col" className="py-3 pr-4 font-medium">Confronto</th>
              <th scope="col" className="py-3 pr-4 font-medium">Resultado do atleta</th>
              <th scope="col" className="py-3 text-right font-medium">Cartel UFC anterior do rival</th>
            </tr>
          </thead>
          <tbody>
            {data.data.rows.map((row) => (
              <tr key={row.fightId} className="border-b border-line-soft">
                <td className="py-3 pr-4">
                  <Link to={"/lutadores/" + row.opponentId} className="font-medium underline-offset-4 hover:underline">
                    {row.opponentName}
                  </Link>
                </td>
                <td className="py-3 pr-4 text-muted num">{fmt.date(row.date)}</td>
                <td className="py-3 pr-4 text-muted">
                  {row.outcome === "win" ? "Vitória" : row.outcome === "loss" ? "Derrota" :
                    row.outcome === "draw" ? "Empate" : "Sem resultado"}
                </td>
                <td className="py-3 text-right font-medium num">
                  {row.priorWins} V / {row.priorLosses} D
                  {(row.priorDraws > 0 || row.priorNoContests > 0) &&
                    " / " + row.priorDraws + " E / " + row.priorNoContests + " NC"}
                  <span className="ml-2 text-xs font-normal text-faint">n={row.priorTotal}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.data.unavailable > 0 &&
        <p className="mt-3 text-xs text-muted">
          {data.data.unavailable} adversário(s) sem histórico verificável nesta consulta.
        </p>}
      <p className="mt-3 max-w-3xl text-xs leading-relaxed text-faint">
        Cartel reconstruído apenas com lutas UFC datadas anteriores ao confronto.
        Lutas no mesmo dia são excluídas por falta de ordem temporal confirmada.
        Não considera outras organizações nem é uma classificação da qualidade do adversário.
        Os registros históricos podem ser incompletos.
      </p>
    </>
  );
}

function FinishingRounds({ f }: { f: FighterProfile }) {
  const report = summarizeFinishingRounds(f.fights);
  const max = Math.max(1, ...report.finishes.map((entry) => entry.wins + entry.losses));
  return (
    <section aria-label="Encerramentos por round" className="min-w-0">
      <SectionHeader
        title="Encerramentos por round"
        as="h3"
        description="Somente nocautes e finalizações; decisões não são tratadas como encerramento do round."
      />
      {report.eligibleFinishes === 0 ? (
        <p className="text-sm text-muted">Sem encerramentos por KO/TKO ou SUB com round conhecido.</p>
      ) : (
        <ol className="grid grid-cols-5 gap-3" aria-label="Distribuição dos encerramentos">
          {report.finishes.map((entry) => {
            const total = entry.wins + entry.losses;
            return (
              <li key={entry.round} className="min-w-0">
                <div className="flex h-28 items-end justify-center gap-1 border-b border-line-soft pb-1" aria-hidden="true">
                  <div
                    className="w-3 rounded-t-xs bg-text"
                    style={{ height: (entry.wins === 0 ? 0 : Math.max(3, 94 * entry.wins / max)) + "px" }}
                  />
                  <div
                    className="w-3 rounded-t-xs bg-faint"
                    style={{ height: (entry.losses === 0 ? 0 : Math.max(3, 94 * entry.losses / max)) + "px" }}
                  />
                </div>
                <p className="mt-2 text-center text-xs font-semibold">R{entry.round}</p>
                <p className="mt-1 text-center text-xs text-faint num">
                  {entry.wins} V · {entry.losses} D
                </p>
                <span className="sr-only">Round {entry.round}: {total} encerramentos, {entry.wins} vitórias e {entry.losses} derrotas</span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-3 text-xs text-muted">
        <span className="font-semibold num">{report.eligibleFinishes}</span> encerramentos com round,
        {" "}<span className="num">{report.decisionWins + report.decisionLosses}</span> decisões,
        {" "}<span className="num">{report.unknownRound}</span> encerramentos sem round,
        {" "}<span className="num">{report.otherOutcomes}</span> outros resultados ou métodos.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-faint">
        Estes são rounds de término, não estatísticas de golpes por round.
        A amostra inclui apenas resultados identificados no histórico UFC publicado.
      </p>
    </section>
  );
}

export function OppositionContext({ f }: { f: FighterProfile }) {
  return (
    <section id="contexto" className="scroll-mt-24">
      <SectionHeader
        title="Histórico e adversários"
        description="Contexto descritivo de encerramentos e dos últimos adversários identificados, sem probabilidade de vitória."
      />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)]">
        <FinishingRounds f={f} />
        <section aria-label="Histórico anterior dos últimos adversários">
          <SectionHeader
            as="h3"
            title="Adversários recentes"
            description="Até 5 rivais, somente confrontos datados com IDs confirmados."
          />
          <OpponentContext f={f} />
        </section>
      </div>
    </section>
  );
}

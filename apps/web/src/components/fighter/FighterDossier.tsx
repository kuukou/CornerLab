import type { FighterProfile } from "@/data/schema";
import { fmt } from "@/lib/format";
import { fighterDossier } from "@/lib/fighterDossier";
import { SectionHeader } from "@/components/ui/primitives";

/** Quick context to decide what deserves deeper inspection, not a prediction. */
export function FighterDossier({ fighter }: { fighter: FighterProfile }) {
  const report = fighterDossier(fighter);
  return (
    <section aria-label="Dossiê do atleta" className="corner-screen-intro">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <SectionHeader title="Dossiê do atleta" description="Leitura objetiva dos últimos cinco confrontos UFC datados, sem projeção de vitória." />
        <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted num">
          {report.careerSample} registros datados
        </span>
      </div>
      {report.sample === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
          Ainda não há combates concluídos com data para produzir um recorte recente confiável.
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="corner-surface rounded-2xl border border-line p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-faint">Momento recente</p>
              <p className="num mt-3 text-2xl font-black">{report.wins} V <span className="text-muted">·</span> {report.losses} D</p>
              <p className="mt-2 text-xs text-muted">
                {report.sample} luta{report.sample !== 1 ? "s" : ""} analisada{report.sample !== 1 ? "s" : ""}
                {report.draws > 0 ? " · " + report.draws + " empate(s)" : ""}
                {report.nc > 0 ? " · " + report.nc + " sem resultado" : ""}
              </p>
            </div>
            <div className="corner-surface rounded-2xl border border-line p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-faint">Vitórias por interrupção</p>
              <p className="num mt-3 text-2xl font-black">{report.winFinishes}<span className="ml-1 text-base text-faint">/ {report.wins} vitórias</span></p>
              <p className="mt-2 text-xs text-muted">KO/TKO ou finalização no recorte. Decisões não contam.</p>
            </div>
            <div className="corner-surface rounded-2xl border border-line p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-faint">Cobertura dos golpes</p>
              <p className="num mt-3 text-2xl font-black">{report.strikeCoverage}<span className="ml-1 text-base text-faint">/ {report.sample} lutas</span></p>
              <p className="mt-2 text-xs text-muted">Golpes conectados e recebidos disponíveis no mesmo confronto.</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-soft bg-surface/50 px-4 py-3">
            <p className="text-xs leading-relaxed text-muted">
              Última luta datada: <span className="font-semibold text-text num">{fmt.date(report.lastDate)}</span>.
              {" "}{report.identifiableOpponents}/{report.sample} adversários com ID identificado.
            </p>
            <span className="text-xs font-medium text-faint">Amostra curta não define tendência futura.</span>
          </div>
        </>
      )}
    </section>
  );
}

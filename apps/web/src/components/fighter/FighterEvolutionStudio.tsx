import { useState, type CSSProperties } from "react";
import { Link } from "react-router";
import type { FighterProfile } from "@/data/schema";
import { fmt } from "@/lib/format";
import {
  EVOLUTION_METRICS, fighterEvolution, pointMetric, trendStatus,
  type EvolutionMetric, type EvolutionReport,
} from "@/lib/fighterEvolution";
import { EChart, baseAxis, baseTooltip } from "@/components/charts/EChart";
import { EmptyState, SectionHeader } from "@/components/ui/primitives";

const resultName = { win: "Vitória", loss: "Derrota", draw: "Empate", nc: "Sem resultado" };
const resultStyle = {
  win: "border-positive/40 bg-positive/10 text-text",
  loss: "border-accent/40 bg-accent/10 text-text",
  draw: "border-line bg-raised text-muted",
  nc: "border-line bg-raised text-muted",
};
const intOrDash = (n: number | null) => n === null ? "—" : n.toLocaleString("pt-BR");
const dec = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const dateText = (s: string) => fmt.date(s);
const htmlEscape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function Snapshot({ report }: { report: EvolutionReport }) {
  const count = report.recent.length;
  const outcome = `${report.outcomes.wins}V · ${report.outcomes.losses}D` +
    (report.outcomes.draws ? ` · ${report.outcomes.draws}E` : "") +
    (report.outcomes.nc ? ` · ${report.outcomes.nc}NC` : "");
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-line bg-surface p-4">
        <p className="text-xs font-semibold text-muted">Últimas lutas</p>
        <p className="num mt-3 text-2xl font-extrabold">{count}<span className="ml-1 text-base text-faint">/5</span></p>
        <p className="mt-2 text-xs text-muted">Lutas concluídas com data</p>
      </div>
      <div className="rounded-xl border border-line bg-surface p-4">
        <p className="text-xs font-semibold text-muted">Resultados recentes</p>
        <p className="num mt-3 text-xl font-extrabold">{count ? outcome : "—"}</p>
        <p className="mt-2 text-xs text-muted">Somente resultados registrados</p>
      </div>
      <div className="rounded-xl border border-line bg-surface p-4">
        <p className="text-xs font-semibold text-muted">Sequência atual</p>
        <p className="num mt-3 text-xl font-extrabold">
          {report.streak ? `${report.streak.count} ${report.streak.result === "win" ? "vitória" : "derrota"}${report.streak.count > 1 ? "s" : ""}` : "—"}
        </p>
        <p className="mt-2 text-xs text-muted">{report.streak ? "Consecutivas, no histórico datado" : "Sem sequência decisiva atual"}</p>
      </div>
    </div>
  );
}

function EvolutionChart({ report }: { report: EvolutionReport }) {
  const [metric, setMetric] = useState<EvolutionMetric>("sig_strikes");
  const selected = EVOLUTION_METRICS.find((m) => m.value === metric)!;
  const values = report.recent.map((point) => pointMetric(point, metric));
  const observed = values.filter((v): v is number => v !== null).length;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold tracking-tight">Evolução luta a luta</h3>
          <p className="mt-1 text-sm text-muted">Selecione uma estatística. São contagens por combate, sem ajuste pela duração.</p>
        </div>
        <span className="rounded-lg bg-raised px-3 py-2 text-xs font-semibold text-muted num">
          {observed}/{report.recent.length} lutas com dados
        </span>
      </div>
      <div role="group" aria-label="Métrica de evolução" className="mt-5 flex flex-wrap gap-2">
        {EVOLUTION_METRICS.map((item) => (
          <button key={item.value} type="button" aria-pressed={metric === item.value}
            onClick={() => setMetric(item.value)}
            className={`press min-h-11 rounded-lg border px-3 text-xs font-semibold transition-colors sm:text-sm ${metric === item.value
              ? "border-accent bg-accent text-on-accent"
              : "border-line bg-bg text-muted hover:border-accent/50 hover:text-text"}`}>
            {item.short}
          </button>
        ))}
      </div>
      {observed < 2 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line p-5 text-sm text-muted">
          Ainda não há duas lutas com dados de {selected.label.toLowerCase()} neste recorte. Nenhum valor será estimado.
        </p>
      ) : (
        <div className="mt-6">
          <EChart label={`Evolução de ${selected.label.toLowerCase()} nas últimas cinco lutas datadas`}
            height={285} deps={[metric, report]}
            build={(t) => ({
              grid: { left: 37, right: 14, top: 18, bottom: 45 },
              tooltip: {
                ...baseTooltip(t), trigger: "axis",
                formatter: (params: unknown) => {
                  const ps = params as { dataIndex: number }[];
                  const p = report.recent[ps[0]?.dataIndex ?? -1];
                  if (!p) return "";
                  return `<b>${htmlEscape(p.opponent)}</b><br/>${htmlEscape(dateText(p.date))}
                    <br/>${htmlEscape(resultName[p.result])}<br/>${htmlEscape(selected.label)}: ${intOrDash(pointMetric(p, metric))}`;
                },
              },
              xAxis: { type: "category", boundaryGap: false,
                data: report.recent.map((_, i) => `Luta ${i + 1}`),
                ...baseAxis(t), splitLine: { show: false } },
              yAxis: { type: "value", min: 0, ...baseAxis(t) },
              series: [{
                type: "line", name: selected.label, data: values, connectNulls: false,
                smooth: false, symbol: "circle", symbolSize: 9,
                lineStyle: { width: 3, color: t.a },
                itemStyle: { color: t.a }, areaStyle: { opacity: .09, color: t.a },
                emphasis: { focus: "series" },
              }],
            })} />
          <p className="text-xs text-muted">Uma linha interrompida significa dado ausente — não zero.</p>
        </div>
      )}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[33rem] text-sm">
          <caption className="sr-only">{selected.label} por luta, em ordem cronológica</caption>
          <thead><tr className="border-b border-line text-left text-xs text-muted">
            <th scope="col" className="py-2 pr-3 font-semibold">Data</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Adversário</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Resultado</th>
            <th scope="col" className="py-2 text-right font-semibold">{selected.label}</th>
          </tr></thead>
          <tbody>{report.recent.map((p) => (
            <tr key={p.fightId} className="border-b border-line-soft">
              <td className="py-3 pr-3 text-xs text-muted num">{dateText(p.date)}</td>
              <td className="py-3 pr-3 font-semibold">{p.opponent}</td>
              <td className="py-3 pr-3 text-muted">{resultName[p.result]}</td>
              <td className="py-3 text-right font-bold num">{intOrDash(pointMetric(p, metric))}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function Trends({ report }: { report: EvolutionReport }) {
  return (
    <section aria-label="Tendência das dez lutas mais recentes">
      <div className="mb-4">
        <h3 className="text-lg font-bold">Ritmo recente × anterior</h3>
        <p className="mt-1 text-sm text-muted">Média das últimas cinco lutas contra as cinco anteriores. Cada lado exige pelo menos três valores conhecidos.</p>
      </div>
      {!report.trends.length ? (
        <p className="rounded-xl border border-dashed border-line p-5 text-sm text-muted">
          Amostra insuficiente para comparar dois períodos de cinco lutas. O histórico disponível continua exibido acima.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {report.trends.map((trend) => {
            const definition = EVOLUTION_METRICS.find((item) => item.value === trend.metric)!;
            const status = trendStatus(trend);
            return (
              <div key={trend.metric} className="corner-lift rounded-xl border border-line bg-surface p-4">
                <p className="text-sm font-semibold">{definition.label}</p>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="num text-2xl font-extrabold">{dec(trend.latestMean)}</span>
                  <span className="text-sm text-faint">vs. {dec(trend.previousMean)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="text-xs text-muted">Recentes: {trend.latestCount}/5 · anteriores: {trend.previousCount}/5</p>
                  <span className="num text-xs font-bold">
                    {status === "flat" ? "Sem variação" : `${trend.delta > 0 ? "+" : ""}${dec(trend.delta)} por luta`}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {status === "flat" ? "Média estável no recorte." : status === "up"
                    ? definition.better === "lower" ? "Mais golpes recebidos por luta — pior nesse indicador." : "Volume maior por luta neste recorte."
                    : definition.better === "lower" ? "Menos golpes recebidos por luta — melhor nesse indicador." : "Volume menor por luta neste recorte."}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Timeline({ report }: { report: EvolutionReport }) {
  return (
    <section aria-label="Linha do tempo das cinco lutas">
      <h3 className="mb-4 text-lg font-bold">Últimos resultados</h3>
      <ol className="grid gap-2 sm:grid-cols-5">
        {report.recent.map((p, i) => (
          <li key={p.fightId} className="corner-list-item min-w-0 rounded-xl border border-line bg-surface p-3"
              style={{ "--corner-item-index": i } as CSSProperties}>
            <p className="text-[0.7rem] font-semibold text-muted">Luta {i + 1} · {dateText(p.date)}</p>
            <span className={`mt-3 inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${resultStyle[p.result]}`}>{resultName[p.result]}</span>
            <p title={p.opponent} className="mt-2 break-words text-sm font-bold leading-snug">{p.opponent}</p>
            <p className="mt-1 text-xs text-muted">{p.method ?? "Método não informado"}</p>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">Da luta mais antiga à mais recente, dentro das cinco últimas datadas.</p>
    </section>
  );
}

function Rounds({ report }: { report: EvolutionReport }) {
  return (
    <section aria-label="Evolução por round">
      <div className="mb-4">
        <h3 className="text-lg font-bold">Desempenho por round</h3>
        <p className="mt-1 text-sm text-muted">Médias de golpes conectados e recebidos, somente com rounds completos e pelo menos duas lutas em cada round.</p>
      </div>
      {!report.rounds.length ? (
        <p className="rounded-xl border border-dashed border-line p-5 text-sm text-muted">
          Não há pelo menos duas lutas recentes com sequência de rounds completa e dados comparáveis.
        </p>
      ) : (
        <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <EChart label="Média de golpes conectados e recebidos em cada round verificado"
              height={230} deps={[report]}
              build={(t) => ({
                grid: { left: 36, right: 10, top: 27, bottom: 30 },
                legend: { top: 0, textStyle: { color: t.muted, fontFamily: t.font, fontSize: 11 } },
                tooltip: { ...baseTooltip(t) },
                xAxis: { type: "category", data: report.rounds.map((r) => `R${r.round}`),
                  ...baseAxis(t), splitLine: { show: false } },
                yAxis: { type: "value", min: 0, ...baseAxis(t) },
                series: [
                  { name: "Conectados", type: "bar", data: report.rounds.map((r) => Number(r.meanStrikes.toFixed(1))),
                    itemStyle: { color: t.a, borderRadius: [4, 4, 0, 0] }, barMaxWidth: 22 },
                  { name: "Recebidos", type: "bar", data: report.rounds.map((r) => Number(r.meanAbsorbed.toFixed(1))),
                    itemStyle: { color: t.b, borderRadius: [4, 4, 0, 0] }, barMaxWidth: 22 },
                ],
              })} />
            <dl className="flex min-w-[7rem] flex-col gap-2">
              {report.rounds.map((r) => (
                <div key={r.round} className="flex items-center justify-between gap-4 border-b border-line-soft py-2 text-xs">
                  <dt className="font-bold">R{r.round}</dt><dd className="text-muted num">n={r.count}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Cada round considera somente lutas que chegaram até ele. Amostras diminuem nos rounds finais;
            são contagens, não taxas por minuto.
          </p>
        </div>
      )}
    </section>
  );
}

/** Replaces the older single-statistic chart without changing the existing UFC history table. */
export function FighterEvolutionStudio({ fighter }: { fighter: FighterProfile }) {
  const report = fighterEvolution(fighter);
  return (
    <section id="evolucao" className="scroll-mt-24">
      <SectionHeader title="Evolução do atleta"
        description="Últimas cinco lutas, sequência, tendências e rendimento por round. Tudo calculado a partir do histórico publicado do UFC." />
      {!report.recent.length ? (
        <EmptyState title="Sem lutas recentes verificáveis">
          Este perfil ainda não tem lutas concluídas com data suficiente para uma análise temporal.
        </EmptyState>
      ) : (
        <div className="grid gap-8">
          <Snapshot report={report} />
          <Timeline report={report} />
          <EvolutionChart report={report} />
          <Trends report={report} />
          <Rounds report={report} />
          <p className="max-w-3xl text-xs leading-relaxed text-muted">
            Os números descrevem o que aconteceu, não o que vai acontecer. Duração das lutas, nível dos adversários
            e mudança de categoria podem alterar as médias. Ausência de dados aparece como “—”, não como zero.
            {" "}<Link to="/metodologia" className="font-semibold underline underline-offset-4">Como calculamos</Link>.
          </p>
        </div>
      )}
    </section>
  );
}

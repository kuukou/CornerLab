import { useDeferredValue, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { loadLab } from "@/data/labData";
import { LAB_KEYS, type LabMetricKey, type LabRow } from "@/data/labSchema";
import { useData } from "@/data/useData";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { ChipGroup, EmptyState, PageSkeleton, SectionHeader } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { fmt, weightClass } from "@/lib/format";
import { categoriesInLab, selectLab, yearsWithActivity, type LabMinFights } from "@/lib/dataLab";
import { metricByKey } from "@/lib/metrics";

const DEFAULT_METRIC: LabMetricKey = "slpm";
const SHOW_STEP = 30;
const METRIC_OPTIONS = LAB_KEYS.map((key) => ({
  key,
  name: metricByKey[key]!.short ?? metricByKey[key]!.label,
}));
const MIN_OPTIONS: LabMinFights[] = [5, 10, 20];

function MetricTopTen({ rows, metricKey }: { rows: LabRow[]; metricKey: LabMetricKey }) {
  const top = rows.slice(0, 10);
  const def = metricByKey[metricKey]!;
  const max = Math.max(0, ...top.map((r) => r.metrics[metricKey] ?? 0));
  const renderBars = metricKey !== "diff" && max > 0;

  return (
    <section className="min-w-0" aria-labelledby="lab-top">
      <SectionHeader
        id="lab-top"
        title="Top 10 do recorte"
        description={
          def.higherIsBetter === false
            ? "Ordem crescente: menor valor registrado primeiro. Barra representa a magnitude, não desempenho."
            : "Maiores valores registrados primeiro. As barras representam os valores da métrica, não probabilidade."
        }
      />
      <ol className="space-y-0">
        {top.map((row, i) => {
          const value = row.metrics[metricKey]!;
          const width = renderBars ? (value / max) * 100 : 0;
          return (
            <li key={row.id} className="corner-enter group grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border-b border-line-soft px-2 py-3 transition-colors hover:bg-hover">
              <span className="text-xs text-faint num">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0">
                <Link
                  to={"/lutadores/" + row.id}
                  className="block truncate text-sm font-medium underline-offset-4 hover:underline"
                  title={row.name}
                >
                  {row.name}
                </Link>
                {renderBars && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line-soft" aria-hidden="true">
                    <div
                      className="corner-premium-bar h-full rounded-full bg-accent"
                      style={{ width: Math.max(0, Math.min(100, width)) + "%" }}
                    />
                  </div>
                )}
              </div>
              <span className="text-right text-sm font-semibold num">{def.format(value)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs leading-relaxed text-faint">
        Ranking descritivo. Os valores são médias de carreira no UFC, sem ajuste por
        nível de oposição ou mudança de categoria.
      </p>
    </section>
  );
}

export function DataLabPage() {
  const state = useData(loadLab, "lab");
  const [params, setParams] = useSearchParams();
  const search = (params.get("q") ?? "").slice(0, 70);
  const query = useDeferredValue(search);
  const wc = (params.get("categoria") ?? "").slice(0, 80);
  const year = /^\d{4}$/.test(params.get("ano") ?? "") ? params.get("ano")! : "";
  const maybeMetric = params.get("indicador");
  const metric: LabMetricKey = LAB_KEYS.find((k) => k === maybeMetric) ?? DEFAULT_METRIC;
  const min = Number(params.get("min"));
  const minFights: LabMinFights = MIN_OPTIONS.find((v) => v === min) ?? 5;
  const [limit, setLimit] = useState<{ key: string; value: number }>({ key: "", value: SHOW_STEP });
  const viewKey = [query, wc, year, metric, minFights].join("|");
  const visible = limit.key === viewKey ? limit.value : SHOW_STEP;

  const categories = useMemo(() =>
    state.status === "ready" ? categoriesInLab(state.data.rows) : [],
  [state]);
  const years = useMemo(() =>
    state.status === "ready" ? yearsWithActivity(state.data.rows) : [],
  [state]);
  const selection = useMemo(() =>
    state.status === "ready"
      ? selectLab(state.data.rows, {
          query, weightClass: wc, lastFightYear: year, minFights, metric,
        })
      : null,
  [state, query, wc, year, minFights, metric]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error" || !selection) {
    return (
      <div className="container-page pt-10 sm:pt-12">
        <h1 className="text-4xl font-extrabold tracking-tight wdth-condensed">Data Lab</h1>
        <div className="mt-10">
          <EmptyState title="Dados do laboratório indisponíveis">
            O índice do Data Lab precisa estar completo e corresponder ao snapshot validado.
            As estatísticas e os perfis do CornerLab continuam acessíveis normalmente.
            <Link to="/lutadores" className="mt-3 block font-medium underline underline-offset-4">
              Abrir o diretório de lutadores
            </Link>
          </EmptyState>
        </div>
      </div>
    );
  }

  const def = metricByKey[metric]!;
  const ranked = selection.ranked;

  return (
    <div className="container-page pt-12">
      <header className="corner-screen-intro">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
          Exploração de dados
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight wdth-condensed sm:text-5xl">Data Lab</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
          Compare indicadores de carreira entre lutadores, filtre por categoria e atividade
          e explore rankings calculados exclusivamente a partir do snapshot publicado.
          Sem estimativas de vitória e sem números inventados.
        </p>
      </header>

      <section aria-label="Filtros do Data Lab" className="corner-surface mt-9 rounded-2xl border border-line p-4 sm:p-6">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,0.85fr)_minmax(0,0.75fr)]">
          <label className="block min-w-0">
            <span className="mb-1.5 block text-xs font-medium text-muted">Buscar atleta</span>
            <span className="flex h-11 items-center gap-2 rounded-lg border border-line bg-bg px-3 focus-within:border-accent">
              <Icon name="search" size={16} className="shrink-0 text-faint" />
              <input
                type="search"
                value={search}
                maxLength={70}
                onChange={(event) => update("q", event.target.value)}
                placeholder="Nome ou apelido"
                className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
              />
            </span>
          </label>

          <label className="block min-w-0">
            <span className="mb-1.5 block text-xs font-medium text-muted">Indicador de carreira</span>
            <select
              className="h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm text-text focus:border-accent"
              value={metric}
              onChange={(event) => update("indicador", event.target.value === DEFAULT_METRIC ? "" : event.target.value)}
            >
              {METRIC_OPTIONS.map((item) => (
                <option key={item.key} value={item.key}>{item.name}</option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="mb-1.5 block text-xs font-medium text-muted">Ano da última luta</span>
            <select
              className="h-10 w-full rounded-sm border border-line bg-bg px-3 text-sm text-text focus:border-text"
              value={year}
              onChange={(event) => update("ano", event.target.value)}
            >
              <option value="">Todos os anos</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="mb-1.5 block text-xs font-medium text-muted">Mínimo de lutas no UFC</span>
            <select
              className="h-10 w-full rounded-sm border border-line bg-bg px-3 text-sm text-text focus:border-text"
              value={minFights}
              onChange={(event) => update("min", event.target.value === "5" ? "" : event.target.value)}
            >
              {MIN_OPTIONS.map((n) => <option key={n} value={n}>{n} lutas</option>)}
            </select>
          </label>
        </div>
        <div className="mt-4">
          <ChipGroup
            label="Categoria de peso"
            value={wc}
            onChange={(v) => update("categoria", v)}
            options={[
              { value: "", label: "Todas", count: state.data.total_fighters },
              ...categories.map((c) => ({
                value: c,
                label: weightClass(c),
                count: state.data.rows.filter((r) => r.weight_class === c).length,
              })),
            ]}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-3">
          <p className="text-xs leading-relaxed text-faint">
            O ano filtra a <strong className="font-semibold text-muted">última luta registrada</strong>.
            As médias continuam abrangendo toda a carreira no UFC.
          </p>
          <button
            type="button"
            className="text-xs font-medium text-muted underline underline-offset-4 hover:text-text"
            onClick={() => setParams(new URLSearchParams(), { replace: true })}
          >
            Limpar filtros
          </button>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-x-9 gap-y-4 border-b border-line-soft pb-7" aria-live="polite">
        <div>
          <p className="text-xs text-faint">Atletas no recorte</p>
          <p className="mt-1 text-3xl font-bold num wdth-condensed">{fmt.int(selection.candidateCount)}</p>
        </div>
        <div>
          <p className="text-xs text-faint">Elegíveis para o ranking</p>
          <p className="mt-1 text-3xl font-bold num wdth-condensed">{fmt.int(selection.eligibleCount)}</p>
        </div>
        <div>
          <p className="text-xs text-faint">Excluídos por amostra ou dado ausente</p>
          <p className="mt-1 text-3xl font-bold text-muted num wdth-condensed">{fmt.int(selection.excludedCount)}</p>
        </div>
        <div>
          <p className="text-xs text-faint">Atletas na base</p>
          <p className="mt-1 text-3xl font-bold text-muted num wdth-condensed">{fmt.int(state.data.total_fighters)}</p>
        </div>
      </div>

      {ranked.length === 0 ? (
        <div className="mt-10">
          <EmptyState icon="search" title="Nenhum atleta elegível no recorte">
            Ajuste categoria, ano ou mínimo de lutas. Não substituímos estatísticas
            ausentes por zero nem incluímos atletas sem amostra suficiente.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <MetricTopTen rows={ranked} metricKey={metric} />
            <section className="corner-surface rounded-2xl border border-line p-5 sm:p-6">
              <h2 className="text-xl font-semibold tracking-tight wdth-semi">{def.label}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">{def.description}</p>
              <div className="mt-7 space-y-4 border-t border-line-soft pt-5">
                <p className="text-sm font-medium">
                  {def.higherIsBetter === false ? "Ordenação: menor valor primeiro" : "Ordenação: maior valor primeiro"}
                </p>
                <p className="text-sm text-muted">
                  <strong className="font-medium text-text">{minFights}+ lutas no UFC</strong> para participar.
                  {metric === "finish" && (
                    <> Esta taxa exige também pelo menos <strong className="text-text">3 vitórias no UFC</strong>.</>
                  )}
                </p>
                <p className="text-sm text-muted">
                  Os valores refletem a carreira registrada. A quantidade exata de lutas com
                  estatísticas completas pode ser menor que o número de lutas exibido.
                </p>
              </div>
              <p className="mt-7 text-xs text-faint">
                Base gerada em {fmt.date(state.data.source_generated_at.slice(0, 10))}.
                O recorte é descritivo, não um ranking oficial de habilidade.
              </p>
              <Link
                to="/metodologia"
                className="mt-4 inline-block text-sm font-medium text-text underline underline-offset-4"
              >
                Entender as métricas
              </Link>
            </section>
          </div>

          <section className="mt-14" aria-labelledby="lab-rankings">
            <SectionHeader
              id="lab-rankings"
              title="Ranking detalhado"
              description={
                ranked.length + " atletas elegíveis. Empates são ordenados pelo nome; não há desempate por desempenho."
              }
            />
            <ol className="grid gap-2 sm:grid-cols-2 lg:hidden" aria-label="Ranking detalhado em cartões">
              {ranked.slice(0, visible).map((row, i) => (
                <li key={row.id} className="corner-enter corner-interactive-surface corner-surface min-w-0 rounded-xl border border-line p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="num text-xs font-bold text-accent">{String(i + 1).padStart(2, "0")}</span>
                    <FighterPhoto id={row.id} name={row.name} />
                    <div className="min-w-0 flex-1">
                      <Link to={"/lutadores/" + row.id} className="corner-link-arrow group flex items-center justify-between gap-1 text-sm font-bold hover:text-accent">
                        <span className="min-w-0 break-words">{row.name}</span>
                        <span className="corner-link-arrow-icon shrink-0 text-accent"><Icon name="chevronRight" size={16} /></span>
                      </Link>
                      <p className="mt-1 text-xs text-muted">{weightClass(row.weight_class)}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-line-soft pt-3">
                    <div><p className="text-2xs text-faint">{def.short ?? def.label}</p>
                      <p className="mt-1 text-xl font-extrabold num">{def.format(row.metrics[metric])}</p></div>
                    <div className="text-right">
                      <p className="text-xs text-muted num">{row.ufc_fights} lutas UFC</p>
                      <p className="mt-1 text-xs text-faint num">{fmt.date(row.last_fight_date)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[42rem] text-sm">
                <caption className="sr-only">Atletas elegíveis organizados por {def.label}</caption>
                <thead>
                  <tr className="border-b border-line text-left text-xs text-faint">
                    <th scope="col" className="py-3 pr-3 font-medium">#</th>
                    <th scope="col" className="py-3 pr-4 font-medium">Lutador</th>
                    <th scope="col" className="py-3 pr-4 font-medium">Categoria</th>
                    <th scope="col" className="py-3 pr-4 text-right font-medium">{def.short ?? def.label}</th>
                    <th scope="col" className="py-3 pr-4 text-right font-medium">Lutas UFC</th>
                    {metric === "finish" && (
                      <th scope="col" className="py-3 pr-4 text-right font-medium">Vitórias UFC</th>
                    )}
                    <th scope="col" className="py-3 text-right font-medium">Última luta</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.slice(0, visible).map((row, i) => (
                    <tr key={row.id} className="group border-b border-line-soft hover:bg-hover">
                      <td className="py-3 pr-3 text-xs text-faint num">{i + 1}</td>
                      <td className="py-3 pr-4">
                        <span className="flex items-center gap-2">
                          <FighterPhoto id={row.id} name={row.name} />
                          <Link to={"/lutadores/" + row.id} className="font-medium underline-offset-4 group-hover:underline">
                            {row.name}
                          </Link>
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-muted">{weightClass(row.weight_class)}</td>
                      <td className="py-3 pr-4 text-right font-semibold num">{def.format(row.metrics[metric])}</td>
                      <td className="py-3 pr-4 text-right text-muted num">{row.ufc_fights}</td>
                      {metric === "finish" && (
                        <td className="py-3 pr-4 text-right text-muted num">{row.ufc_wins}</td>
                      )}
                      <td className="py-3 text-right text-muted num">{fmt.date(row.last_fight_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {visible < ranked.length && (
              <button
                type="button"
                className="press mt-6 min-h-11 rounded-xl border border-line px-5 text-sm font-semibold hover:border-accent/40 hover:bg-hover"
                onClick={() => setLimit({ key: viewKey, value: visible + SHOW_STEP })}
              >
                Mostrar mais
                <span className="ml-2 text-faint num">
                  {visible} de {ranked.length}
                </span>
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}

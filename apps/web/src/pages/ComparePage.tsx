import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "@/data/api";
import type { FightLine, FighterProfile, FighterSummary } from "@/data/schema";
import { useData } from "@/data/useData";
import { fmt, outcomeLabel, weightClass } from "@/lib/format";
import { METRICS, edge } from "@/lib/metrics";
import { MatchupTape } from "@/components/tape/MatchupTape";
import { FighterPicker } from "@/components/fighter/FighterPicker";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { FightIntelligence } from "@/components/fight/FightIntelligence";
import { FightIQStudio } from "@/components/fight/FightIQStudio";
import { PremiumComparison } from "@/components/fight/PremiumComparison";
import { FighterEvolutionCompare } from "@/components/fighter/FighterEvolutionCompare";
import { ChanceButton } from "@/components/fight/ChanceButton";
import { CompareOpposition } from "@/components/fight/CompareOpposition";
import { EChart, baseAxis, baseTooltip } from "@/components/charts/EChart";
import { EmptyState, FormStrip, PageSkeleton, SectionHeader } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { NoData } from "./HomePage";

const ID = /^[0-9a-f]{16}$/;

export function ComparePage() {
  const index = useData(api.fighters, "fighters");
  const [params, setParams] = useSearchParams();
  const aId = ID.test(params.get("a") ?? "") ? params.get("a")! : null;
  const bId = ID.test(params.get("b") ?? "") ? params.get("b")! : null;
  const requested = params.get("visao");
  const active: ComparisonTab = requested === "numbers" || requested === "trajectory" ? requested : "overview";

  if (index.status === "loading") return <PageSkeleton />;
  if (index.status === "error") return <NoData />;

  const byId = new Map(index.data.map((f) => [f.id, f]));
  const set = (side: "a" | "b", f: FighterSummary) => {
    const next = new URLSearchParams(params);
    next.set(side, f.id);
    setParams(next, { replace: true });
  };
  const swap = () => {
    const next = new URLSearchParams(params);
    next.delete("a");
    next.delete("b");
    if (bId) next.set("a", bId);
    if (aId) next.set("b", aId);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const selectView = (view: ComparisonTab) => {
    const next = new URLSearchParams(params);
    if (view === "overview") next.delete("visao");
    else next.set("visao", view);
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const selectedPair = !!aId && !!bId && aId !== bId;
  const picker = (
    <div className="grid items-end gap-4 py-5 md:grid-cols-[1fr_auto_1fr]">
      <FighterPicker fighters={index.data} value={aId ? (byId.get(aId) ?? null) : null} onChange={(f) => set("a", f)} side="a" label="Lutador A" />
      <button type="button" onClick={swap} disabled={!aId && !bId}
        className="press mx-auto inline-flex size-12 items-center justify-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-accent/40 hover:bg-hover hover:text-text disabled:opacity-40"
        aria-label="Inverter lados">
        <Icon name="swap" />
      </button>
      <FighterPicker fighters={index.data} value={bId ? (byId.get(bId) ?? null) : null} onChange={(f) => set("b", f)} side="b" label="Lutador B" />
    </div>
  );

  return (
    <div className="container-page pt-7 sm:pt-10">
      <div className="flex flex-wrap items-center gap-3">
        <p className="corner-eyebrow text-accent">CornerLab / Fight IQ</p>
        <span className="h-px w-8 bg-line" aria-hidden="true" />
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Inteligência de confronto</p>
      </div>
      <h1 className="corner-title mt-3 text-[clamp(2.2rem,5vw,4rem)] font-black leading-[1.05]">Comparar lutadores</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Explore o mapa técnico interativo, indicadores de carreira e evolução com dados verificados. Sem inferir lesões, alvos corporais ou chances reais de vitória.
      </p>
      {selectedPair ? (
        <details className="group mt-5 rounded-xl border border-line-soft bg-surface/50 px-4 transition-colors hover:border-accent/35 open:border-accent/40">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-muted hover:text-text [&::-webkit-details-marker]:hidden">
            Alterar os atletas do confronto
            <Icon name="chevronDown" size={16} className="transition-transform group-open:rotate-180" />
          </summary>
          <div className="border-t border-line-soft">{picker}</div>
        </details>
      ) : (
        <div className="corner-surface mt-7 rounded-2xl border border-line px-4 sm:px-6">
          <p className="pt-5 text-sm font-semibold">{aId && bId && aId === bId ? "Escolha atletas diferentes" : aId || bId ? "Selecione o outro atleta" : "Escolha dois atletas para comparar"}</p>
          <p className="mt-1 text-xs text-muted">A análise aparece quando os dois lutadores estiverem selecionados.</p>
          {picker}
        </div>
      )}
      {selectedPair && <Comparison key={aId + "-" + bId} aId={aId!} bId={bId!} active={active} onChange={selectView} />}
    </div>
  );
}

type ComparisonTab = "overview" | "numbers" | "trajectory";

function Comparison({ aId, bId, active, onChange }: { aId: string; bId: string; active: ComparisonTab; onChange: (view: ComparisonTab) => void }) {
  const pair = useData(() => Promise.all([api.fighter(aId), api.fighter(bId)]), aId + "-" + bId);
  if (pair.status === "loading") return <div className="mt-8 h-96 skeleton rounded-2xl" />;
  if (pair.status === "error")
    return <div className="mt-8"><EmptyState title="Perfil indisponível">Um dos perfis não está no snapshot publicado.</EmptyState></div>;
  const [a, b] = pair.data;
  return (
    <>
      <Summary a={a} b={b} active={active} onChange={onChange} />
      <div key={active} id="fight-iq-panel" role="tabpanel" aria-labelledby={"fight-iq-tab-" + active} className="animate-expand pt-2">
        {active === "overview" && (
          <div className="mx-auto max-w-5xl">
            <div className="mt-7 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="corner-eyebrow text-accent">01 / Panorama</p>
                <h2 className="corner-title mt-1 text-2xl font-black sm:text-3xl">O que os dados revelam</h2>
              </div>
              <p className="max-w-sm text-xs text-muted">Leitura descritiva, sem previsão de resultado ou garantia de vitória.</p>
            </div>
            <FightIQStudio a={a} b={b} />
            <ChanceButton a={a} b={b} />
            <FightIntelligence a={a} b={b} variant="compact" />
          </div>
        )}
        {active === "numbers" && (
          <div className="mx-auto max-w-5xl">
            <PremiumComparison a={a} b={b} />
            <section aria-labelledby="medidas" className="mt-12">
              <SectionHeader id="medidas" title="Medidas e experiência" description="Características físicas e quantidade de lutas registradas. As médias técnicas já aparecem no Raio-X acima." />
              <MatchupTape a={a} b={b} variant="physical" />
            </section>
            <div className="mt-12"><Edges a={a} b={b} /></div>
            <Probabilities />
          </div>
        )}
        {active === "trajectory" && (
          <div className="mx-auto max-w-5xl">
            <FighterEvolutionCompare a={a} b={b} />
            <CompareOpposition a={a} b={b} />
            <Recent a={a} b={b} />
            <VolumeChart a={a} b={b} />
          </div>
        )}
      </div>
    </>
  );
}

function SummarySide({ f, side }: { f: FighterProfile; side: "a" | "b" }) {
  return (
    <div className={"min-w-0 " + (side === "b" ? "text-right" : "")}>
      <div className={"mb-4 flex " + (side === "b" ? "justify-end" : "")}>
        <FighterPhoto id={f.id} name={f.name} size="poster" />
      </div>
      <span className={"mb-3 block h-1 w-10 " + (side === "a" ? "bg-side-a" : "ml-auto bg-side-b")} />
      <Link to={"/lutadores/" + f.id} className="corner-title block max-w-full break-words text-[clamp(1rem,3.7vw,2.25rem)] font-black leading-[1.1] hover:text-accent sm:text-[clamp(1.6rem,3.5vw,2.6rem)]">
        {f.name}
      </Link>
      <p className="mt-2 text-xs text-muted num sm:text-sm">{fmt.record(f.record)} · {weightClass(f.weight_class)}</p>
      <div className={"mt-3 flex " + (side === "b" ? "justify-end" : "")}>
        <FormStrip form={f.derived.recent_form} size="sm" />
      </div>
    </div>
  );
}

const comparisonTabs: { key: ComparisonTab; label: string; note: string }[] = [
  { key: "overview", label: "Panorama", note: "Leitura rápida" },
  { key: "numbers", label: "Raio-X completo", note: "Todos os indicadores" },
  { key: "trajectory", label: "Evolução", note: "Histórico e momento" },
];

function Summary({ a, b, active, onChange }: {
  a: FighterProfile;
  b: FighterProfile;
  active: ComparisonTab;
  onChange: (tab: ComparisonTab) => void;
}) {
  return (
    <section aria-label="Resumo do duelo" className="corner-hero corner-screen-intro relative mt-7 overflow-hidden rounded-3xl border border-line px-4 pb-5 pt-6 sm:px-9 sm:pb-9 sm:pt-8">
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="corner-eyebrow text-accent">Matchup / Fight IQ</p>
          <span className="text-xs font-medium text-muted">Comparação de carreira · UFC</span>
        </div>
        <div className="mt-7 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
          <SummarySide f={a} side="a" />
          <span className="rounded-full border border-accent/35 bg-bg/90 px-2.5 py-2 text-xs font-black uppercase text-accent sm:px-4 sm:py-3 sm:text-base" aria-hidden="true">VS</span>
          <SummarySide f={b} side="b" />
        </div>
        <div className="mt-7 border-t border-line-soft pt-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">Explore a análise</p>
          <div role="tablist" aria-label="Visões da análise" className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {comparisonTabs.map((tab, index) => (
              <button key={tab.key} id={"fight-iq-tab-" + tab.key} role="tab" type="button"
                aria-controls="fight-iq-panel" aria-selected={active === tab.key}
                aria-label={tab.label} tabIndex={active === tab.key ? 0 : -1}
                onClick={() => onChange(tab.key)}
                onKeyDown={(event) => {
                  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                  if (!step && event.key !== "Home" && event.key !== "End") return;
                  event.preventDefault();
                  const nextIndex = event.key === "Home" ? 0 : event.key === "End"
                    ? comparisonTabs.length - 1 : (index + step + comparisonTabs.length) % comparisonTabs.length;
                  onChange(comparisonTabs[nextIndex]!.key);
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
                }}
                className={"press corner-interactive-surface flex min-h-12 min-w-0 items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-colors sm:min-h-14 sm:justify-between sm:gap-3 sm:px-4 sm:py-3 sm:text-left " +
                  (active === tab.key ? "border-accent/60 bg-raised text-text shadow-[inset_0_2px_0_var(--c-accent)]" : "border-line bg-bg/60 text-text hover:border-accent/50 hover:bg-raised")}>
                <span className="min-w-0">
                  <span className="hidden text-sm font-extrabold sm:block">{tab.label}</span>
                  <span className="block text-xs font-extrabold sm:hidden">{tab.key === "numbers" ? "Raio-X" : tab.label}</span>
                  <span className={"mt-0.5 hidden text-xs sm:block " + (active === tab.key ? "text-muted" : "text-faint")}>{tab.note}</span>
                </span>
                <span className="hidden text-xs font-black opacity-60 num sm:inline">0{index + 1}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Onde cada um leva vantagem, em linguagem simples. Descritivo, sem previsão. */
function Edges({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  const lists = useMemo(() => {
    const res = { a: [] as string[], b: [] as string[] };
    for (const def of METRICS) {
      const e = edge(def, def.get(a), def.get(b));
      if (e) res[e].push(def.short ?? def.label);
    }
    return res;
  }, [a, b]);
  const small = Math.min(a.derived.ufc_fights, b.derived.ufc_fights) < 5;
  return (
    <section aria-labelledby="vantagens">
      <SectionHeader id="vantagens" title="Vantagens estatísticas" />
      {(["a", "b"] as const).map((s) => (
        <div key={s} className="mb-6">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <span className={`size-2 rounded-[2px] ${s === "a" ? "bg-side-a" : "bg-side-b"}`} aria-hidden="true" />
            {(s === "a" ? a : b).name}
          </h3>
          {lists[s].length ? (
            <ul className="flex flex-wrap gap-1.5">
              {lists[s].map((l) => (
                <li key={l} className="rounded-xs border border-line px-2 py-1 text-xs text-muted">
                  {l}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-faint">Nenhuma métrica com vantagem.</p>
          )}
        </div>
      ))}
      {small && (
        <p className="text-xs leading-relaxed text-faint">
          Pelo menos um dos lutadores tem menos de 5 lutas no UFC. Médias com amostra pequena podem mudar bastante
          com uma única luta.
        </p>
      )}
    </section>
  );
}

function Recent({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  const last = (f: FighterProfile) =>
    f.fights
      .filter((x) => x.outcome !== "upcoming")
      .sort((x, y) => (y.date ?? "").localeCompare(x.date ?? ""))
      .slice(0, 3);
  const Item = ({ x }: { x: FightLine }) => (
    <li className="flex justify-between gap-3 border-b border-line-soft py-2 text-sm">
      <span className="min-w-0 truncate">
        <span className={x.outcome === "win" ? "font-medium" : "text-muted"}>{outcomeLabel[x.outcome]}</span>
        <span className="text-faint"> contra </span>
        {x.opponent_name}
      </span>
      <span className="shrink-0 text-xs text-faint num">{fmt.date(x.date)}</span>
    </li>
  );
  return (
    <section aria-labelledby="recentes">
      <SectionHeader id="recentes" title="Últimas lutas" />
      {[a, b].map((f, i) => (
        <div key={f.id} className="mb-6">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <span className={`size-2 rounded-[2px] ${i === 0 ? "bg-side-a" : "bg-side-b"}`} aria-hidden="true" />
            {f.name}
          </h3>
          <ul>{last(f).length ? last(f).map((x) => <Item key={x.fight_id} x={x} />) : <li className="py-2 text-sm text-faint">Sem lutas no UFC.</li>}</ul>
        </div>
      ))}
    </section>
  );
}

function VolumeChart({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  const series = (f: FighterProfile) =>
    f.fights
      .filter((x) => x.outcome !== "upcoming" && x.sig_strikes != null)
      .sort((x, y) => (y.date ?? "").localeCompare(x.date ?? ""))
      .slice(0, 8)
      .reverse();
  const sa = series(a);
  const sb = series(b);
  const n = Math.max(sa.length, sb.length);
  if (n < 2) return null;
  const pad = <T,>(arr: T[]) => [...Array(n - arr.length).fill(null), ...arr];
  return (
    <section aria-labelledby="volume" className="mt-20">
      <SectionHeader
        id="volume"
        title="Golpes significativos nas últimas lutas"
        description="Golpes conectados por confronto, em sequência individual (até oito lutas). A mesma posição não significa a mesma data para os dois atletas; toque nos pontos ou passe o mouse para ver adversário e data."
      />
      <EChart
        label={`Golpes conectados por luta de ${a.name} e ${b.name}`}
        height={300}
        deps={[a.id, b.id]}
        build={(t) => ({
          grid: { left: 36, right: 12, top: 36, bottom: 28 },
          legend: { top: 0, left: 0, icon: "roundRect", itemWidth: 10, itemHeight: 3, textStyle: { color: t.muted, fontFamily: t.font, fontSize: 12 } },
          tooltip: {
            ...baseTooltip(t),
            formatter: (params: unknown) => {
              const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
              const ps = params as { seriesIndex: number; dataIndex: number }[];
              return ps
                .map((p) => {
                  const list = pad(p.seriesIndex === 0 ? sa : sb);
                  const x = list[p.dataIndex] as FightLine | null;
                  if (!x) return "";
                  return `<b>${esc(p.seriesIndex === 0 ? a.name : b.name)}</b>: ${x.sig_strikes} contra ${esc(x.opponent_name)} (${esc(fmt.date(x.date))})`;
                })
                .filter(Boolean)
                .join("<br/>");
            },
          },
          xAxis: { type: "category", data: Array.from({ length: n }, (_, i) => i === n - 1 ? "Última" : String(i + 1)), ...baseAxis(t), splitLine: { show: false } },
          yAxis: { type: "value", ...baseAxis(t) },
          series: [
            { name: a.name, type: "line", data: pad(sa.map((x) => x.sig_strikes)), symbolSize: 6, lineStyle: { width: 2, color: t.a }, itemStyle: { color: t.a }, connectNulls: false, emphasis: { focus: "series" } },
            { name: b.name, type: "line", data: pad(sb.map((x) => x.sig_strikes)), symbolSize: 6, lineStyle: { width: 2, color: t.b }, itemStyle: { color: t.b }, connectNulls: false, emphasis: { focus: "series" } },
          ],
        })}
      />
      <p className="mt-3 text-xs leading-relaxed text-faint">
        Cada linha representa somente as lutas do respectivo atleta, não confrontos simultâneos.
        A primeira posição representa a luta mais antiga no recorte individual; a última, a mais recente.
        {sa.length !== sb.length && " Os atletas têm amostras de tamanhos diferentes, então algumas posições ficam sem pontos."}
      </p>
      <details className="mt-4 rounded-xl border border-line-soft bg-surface/50 px-4 py-3">
        <summary className="flex min-h-9 cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-text">
          Ver os valores e datas em tabela
          <Icon name="chevronDown" size={16} className="text-faint" />
        </summary>
        <div className="mt-3 overflow-x-auto border-t border-line-soft pt-3">
          <table className="w-full min-w-[24rem] text-left text-xs">
            <caption className="sr-only">Golpes significativos conectados por luta, para cada atleta separadamente</caption>
            <thead className="border-b border-line-soft text-faint">
              <tr><th scope="col" className="py-2 pr-3 font-semibold">Atleta</th><th scope="col" className="py-2 pr-3 font-semibold">Data</th><th scope="col" className="py-2 pr-3 font-semibold">Adversário</th><th scope="col" className="py-2 text-right font-semibold">Golpes</th></tr>
            </thead>
            <tbody>
              {([{ f: a, fights: sa, side: "a" }, { f: b, fights: sb, side: "b" }] as const).flatMap(({ f, fights, side }) =>
                fights.map((fight) => (
                  <tr key={side + fight.fight_id} className="border-b border-line-soft last:border-0">
                    <td className="py-2 pr-3 font-semibold text-text"><span aria-hidden="true" className={"mr-2 inline-block size-1.5 rounded-sm " + (side === "a" ? "bg-side-a" : "bg-side-b")} />{f.name}</td>
                    <td className="py-2 pr-3 whitespace-nowrap text-muted num">{fmt.date(fight.date)}</td>
                    <td className="py-2 pr-3 text-muted">{fight.opponent_name}</td>
                    <td className="py-2 text-right font-bold text-text num">{fight.sig_strikes}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Probabilities() {
  return (
    <section aria-labelledby="probabilidades" className="mt-20">
      <SectionHeader id="probabilidades" title="Sobre a simulação" />
      <div className="rounded-md border border-line px-6 py-6 text-sm text-muted measure">
        <p>
          O simulador compara os números de carreira dos dois lutadores para mostrar quem leva vantagem nos dados disponíveis.
          É uma estimativa para explorar o confronto, não uma promessa de resultado.
        </p>
        <Link to="/metodologia#probabilidades" className="mt-3 inline-block font-medium text-text underline underline-offset-4">
          Ver critérios de publicação do modelo
        </Link>
      </div>
    </section>
  );
}

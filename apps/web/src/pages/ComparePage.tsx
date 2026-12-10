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

  if (index.status === "loading") return <PageSkeleton />;
  if (index.status === "error") return <NoData />;

  const byId = new Map(index.data.map((f) => [f.id, f]));
  const set = (side: "a" | "b", f: FighterSummary) => {
    const next = new URLSearchParams(params);
    next.set(side, f.id);
    setParams(next, { replace: true });
  };
  const swap = () => {
    const next = new URLSearchParams();
    if (bId) next.set("a", bId);
    if (aId) next.set("b", aId);
    setParams(next, { replace: true });
  };

  return (
    <div className="container-page pt-12">
      <h1 className="corner-title text-[clamp(2.5rem,5vw,3.8rem)] font-extrabold">Comparar lutadores</h1>
      <p className="mt-2 text-muted measure">
        Escolha dois atletas para ver medidas, médias de carreira e histórico lado a lado. Vermelho e azul indicam o
        lado da comparação, não o corner oficial.
      </p>

      <div className="mt-10 grid items-end gap-4 md:grid-cols-[1fr_auto_1fr]">
        <FighterPicker fighters={index.data} value={aId ? (byId.get(aId) ?? null) : null} onChange={(f) => set("a", f)} side="a" label="Lutador A" />
        <button
          type="button"
          onClick={swap}
          disabled={!aId && !bId}
          className="mx-auto inline-flex size-12 items-center justify-center rounded-sm text-muted transition-colors hover:bg-hover hover:text-text disabled:opacity-40"
          aria-label="Inverter lados"
        >
          <Icon name="swap" />
        </button>
        <FighterPicker fighters={index.data} value={bId ? (byId.get(bId) ?? null) : null} onChange={(f) => set("b", f)} side="b" label="Lutador B" />
      </div>

      {aId && bId && aId !== bId ? (
        <Comparison aId={aId} bId={bId} />
      ) : (
        <div className="mt-14">
          <EmptyState icon="swap" title={aId && aId === bId ? "Escolha dois lutadores diferentes" : "Escolha os dois lados"}>
            Você também pode abrir uma comparação direto do card de um evento.
          </EmptyState>
        </div>
      )}
    </div>
  );
}

function Comparison({ aId, bId }: { aId: string; bId: string }) {
  const pair = useData(() => Promise.all([api.fighter(aId), api.fighter(bId)]), `${aId}-${bId}`);
  if (pair.status === "loading") return <div className="mt-14 h-96 skeleton rounded-md" />;
  if (pair.status === "error")
    return (
      <div className="mt-14">
        <EmptyState title="Perfil indisponível">Um dos perfis não está no snapshot publicado.</EmptyState>
      </div>
    );
  const [a, b] = pair.data;
  return (
    <>
      <Summary a={a} b={b} />
      <PremiumComparison key={`${a.id}-${b.id}`} a={a} b={b} />
      <ChanceButton key={`${a.id}-${b.id}`} a={a} b={b} />
      <FightIntelligence a={a} b={b} />
      <FighterEvolutionCompare a={a} b={b} />
      <CompareOpposition a={a} b={b} />
      <div className="mt-16 grid gap-16 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="medidas">
          <SectionHeader id="medidas" title="Lado a lado" description="Medidas oficiais e médias de carreira no UFC. A barra sólida marca quem leva vantagem na métrica." />
          <MatchupTape a={a} b={b} />
        </section>
        <div className="grid content-start gap-16">
          <Edges a={a} b={b} />
          <Recent a={a} b={b} />
        </div>
      </div>
      <VolumeChart a={a} b={b} />
      <Probabilities />
    </>
  );
}

function SummarySide({ f, side }: { f: FighterProfile; side: "a" | "b" }) {
  return (
    <div className={`min-w-0 ${side === "b" ? "text-right" : ""}`}>
      <div className={`mb-4 flex ${side === "b" ? "justify-end" : ""}`}>
        <FighterPhoto id={f.id} name={f.name} size="profile" />
      </div>
      <span className={`mb-4 block h-1 w-12 ${side === "a" ? "bg-side-a" : "ml-auto bg-side-b"}`} />
      <Link to={`/lutadores/${f.id}`} className="corner-title block max-w-full break-normal text-[clamp(1.2rem,4.5vw,2rem)] font-extrabold leading-tight [overflow-wrap:normal] hover:underline sm:text-[clamp(1.8rem,3.5vw,3rem)]">
        {f.name}
      </Link>
      <p className="mt-1 text-sm text-muted num">
        {fmt.record(f.record)}
        <span className="mx-2 text-faint">/</span>
        {weightClass(f.weight_class)}
      </p>
      <div className={`mt-3 flex ${side === "b" ? "justify-end" : ""}`}>
        <FormStrip form={f.derived.recent_form} size="sm" />
      </div>
    </div>
  );
}

function Summary({ a, b }: { a: FighterProfile; b: FighterProfile }) {
  return (
    <section aria-label="Resumo" className="mt-14 grid grid-cols-2 gap-3 border-b border-line-soft pb-10 sm:gap-6">
      <SummarySide f={a} side="a" />
      <SummarySide f={b} side="b" />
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
        description="Conectados por luta, da mais antiga para a mais recente (até 8). Passe o mouse para ver adversário e data."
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
          xAxis: { type: "category", data: Array.from({ length: n }, (_, i) => `${i - n + 1 === 0 ? "Última" : i - n + 1}`), ...baseAxis(t), splitLine: { show: false } },
          yAxis: { type: "value", ...baseAxis(t) },
          series: [
            { name: a.name, type: "line", data: pad(sa.map((x) => x.sig_strikes)), symbolSize: 6, lineStyle: { width: 2, color: t.a }, itemStyle: { color: t.a }, connectNulls: false, emphasis: { focus: "series" } },
            { name: b.name, type: "line", data: pad(sb.map((x) => x.sig_strikes)), symbolSize: 6, lineStyle: { width: 2, color: t.b }, itemStyle: { color: t.b }, connectNulls: false, emphasis: { focus: "series" } },
          ],
        })}
      />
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

import { useState } from "react";
import { Link, useParams } from "react-router";
import { api, DataUnavailableError } from "@/data/api";
import type { FightLine, FighterProfile } from "@/data/schema";
import { useData } from "@/data/useData";
import { ageFrom, fmt, method, outcomeLabel, stance, weightClass } from "@/lib/format";
import { METRICS } from "@/lib/metrics";
import { EChart, baseAxis, baseTooltip } from "@/components/charts/EChart";
import { FighterLink } from "@/components/fighter/FighterLink";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { WatchButton } from "@/components/fighter/WatchButton";
import { OppositionContext } from "@/components/fighter/OppositionContext";
import { RoundBreakdown } from "@/components/fighter/RoundBreakdown";
import { InfoTip } from "@/components/ui/InfoTip";
import { EmptyState, FormStrip, KindTag, PageSkeleton, SectionHeader } from "@/components/ui/primitives";

export function FighterPage() {
  const { id = "" } = useParams();
  const state = useData(() => api.fighter(id), `fighter-${id}`);

  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") {
    return (
      <div className="container-page pt-16">
        <EmptyState
          title={state.error instanceof DataUnavailableError ? "Lutador não encontrado" : "Perfil indisponível"}
          action={
            <Link to="/lutadores" className="text-sm font-medium underline underline-offset-4">
              Ir para o diretório de lutadores
            </Link>
          }
        >
          Este perfil não está no snapshot publicado. A coleta cobre os próximos eventos e os cards mais recentes.
        </EmptyState>
      </div>
    );
  }
  return <Profile f={state.data} />;
}

const SECTIONS = [
  { id: "estatisticas", label: "Estatísticas" },
  { id: "evolucao", label: "Evolução" },
  { id: "rounds", label: "Por round" },
  { id: "resultados", label: "Resultados" },
  { id: "contexto", label: "Adversários" },
  { id: "historico", label: "Histórico" },
  { id: "fontes", label: "Fontes" },
];

function Profile({ f }: { f: FighterProfile }) {
  const age = ageFrom(f.date_of_birth);
  const completed = f.fights.filter((x) => x.outcome !== "upcoming");
  const next = f.fights.find((x) => x.outcome === "upcoming");

  return (
    <article>
      <header className="corner-hero relative overflow-hidden border-b border-line-soft">
        <div className="container-page relative pb-10 pt-12">
          <nav aria-label="Trilha" className="mb-6 text-sm text-faint">
            <Link to="/lutadores" className="hover:text-text">
              Lutadores
            </Link>
            <span className="mx-2" aria-hidden="true">/</span>
            <span className="text-muted">{f.name}</span>
          </nav>
          <div className="corner-reveal flex flex-wrap items-end justify-between gap-8">
            <div className="flex min-w-0 flex-1 items-center gap-5">
              <FighterPhoto id={f.id} name={f.name} size="profile" eager />
              <div className="min-w-0">
                <h1 className="break-words text-3xl font-extrabold leading-[1.05] tracking-tight wdth-condensed sm:text-[4.5rem] sm:leading-[0.95]">
                  {f.name}
                </h1>
                {f.nickname && <p className="mt-2 text-lg text-muted">“{f.nickname}”</p>}
              </div>
            </div>
            <div className="flex flex-col items-end gap-4 text-right">
              <WatchButton id={f.id} name={f.name} />
              <div>
              <p className="text-3xl font-bold leading-none num wdth-condensed">{fmt.record(f.record)}</p>
              <p className="mt-1.5 flex items-center justify-end gap-1 text-xs text-faint">
                {f.record_scope === "ufc" ? "Cartel no UFC" : "Cartel profissional"}
                <InfoTip label={f.record_scope === "ufc" ? "Cartel no UFC" : "Cartel profissional"} align="end">
                  {f.record_scope === "ufc"
                    ? "Vitórias, derrotas, empates e lutas sem resultado no UFC registradas na base. Lutas em outras organizações não entram."
                    : "Vitórias, derrotas e empates em toda a carreira profissional, incluindo outras organizações, conforme a fonte."}
                </InfoTip>
              </p>
              </div>
            </div>
          </div>

          <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Categoria", weightClass(f.weight_class)],
              ["Idade", age == null ? "—" : `${age} anos`],
              ["Altura", fmt.cm(f.height_cm)],
              ["Envergadura", fmt.cm(f.reach_cm)],
              ["Base", stance(f.stance)],
              ["Lutas no UFC", String(f.derived.ufc_fights)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-faint">{k}</dt>
                <dd className="mt-1 text-md font-medium num">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-faint">Forma recente no UFC</span>
              <FormStrip form={f.derived.recent_form} />
            </div>
          </div>
          {next && (
            <Link
              to={
                next.opponent_id
                  ? `/comparar?a=${f.id}&b=${next.opponent_id}`
                  : next.event_id
                    ? `/eventos/${next.event_id}`
                    : "/eventos"
              }
              className="press group mt-8 flex flex-wrap items-center justify-between gap-4 rounded-md border border-line px-5 py-4 hover:border-faint hover:bg-hover"
            >
              <span>
                <span className="block text-xs font-medium text-accent">Próxima luta</span>
                <span className="mt-1 block text-md font-semibold">
                  contra {next.opponent_name}
                </span>
                <span className="mt-0.5 block text-sm text-muted">
                  {next.event_name}
                  {next.date && <span className="num">, {fmt.date(next.date)}</span>}
                </span>
              </span>
              <span className="text-sm font-medium text-muted group-hover:text-text">
                {next.opponent_id ? "Ver análise do confronto" : "Ver card do evento"}
              </span>
            </Link>
          )}
        </div>
        <nav aria-label="Seções do perfil" className="container-page -mb-px flex gap-2 overflow-x-auto overscroll-x-contain pb-px sm:gap-4">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-t-sm border-b-2 border-transparent px-3 text-sm text-muted transition-colors hover:border-line hover:text-text focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-text sm:px-2"
            >
              {s.label}
            </a>
          ))}
        </nav>
      </header>

      <div className="container-page grid gap-20 pt-14">
        <CareerStats f={f} />
        <Evolution fights={completed} />
        <RoundBreakdown fights={completed} />
        <Outcomes fights={completed} />
        <OppositionContext f={f} />
        <History fights={f.fights} />
        <Sources f={f} />
      </div>
    </article>
  );
}

function CareerStats({ f }: { f: FighterProfile }) {
  if (f.derived.ufc_fights === 0) {
    return (
      <section id="estatisticas" className="scroll-mt-24">
        <SectionHeader title="Estatísticas de carreira" />
        <EmptyState title="Sem lutas concluídas no UFC">
          As médias de carreira só aparecem depois da primeira luta no UFC registrada pela fonte. Exibir zeros aqui
          seria enganoso.
        </EmptyState>
      </section>
    );
  }
  const groups = [
    { title: "Striking", keys: ["slpm", "acc", "sapm", "sdef", "diff"] },
    { title: "Luta agarrada", keys: ["td", "tdacc", "tddef", "sub"] },
    { title: "Resultados", keys: ["finish"] },
  ];
  return (
    <section id="estatisticas" className="scroll-mt-24">
      <SectionHeader
        title="Estatísticas de carreira"
        description={`Médias de ${f.derived.ufc_fights} lutas no UFC registradas pela fonte. Amostras pequenas oscilam muito; leia junto com o histórico.`}
      />
      <div className="grid gap-10 md:grid-cols-3">
        {groups.map((g) => (
          <div key={g.title}>
            <h3 className="mb-2 text-sm font-semibold text-muted">{g.title}</h3>
            <dl className="border-t border-line">
              {g.keys.map((k) => {
                const def = METRICS.find((m) => m.key === k)!;
                const v = def.get(f);
                return (
                  <div key={k} className="flex items-center justify-between gap-4 border-b border-line-soft py-3">
                    <dt className="flex min-w-0 items-center gap-1.5 text-sm">
                      <span className="truncate">{def.short ?? def.label}</span>
                      <InfoTip label={def.label} align="start">
                        {def.description}
                        <span className="mt-2 block">
                          <KindTag kind={def.kind} />
                        </span>
                      </InfoTip>
                    </dt>
                    <dd className="text-xl font-semibold num wdth-condensed">{def.format(v)}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

function Evolution({ fights }: { fights: FightLine[] }) {
  const data = [...fights]
    .filter((x) => x.sig_strikes != null && x.sig_strikes_against != null)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  return (
    <section id="evolucao" className="scroll-mt-24">
      <SectionHeader
        title="Golpes significativos por luta"
        description="Conectados e recebidos em cada luta, em ordem cronológica. Lutas curtas naturalmente têm números menores."
      />
      {data.length < 2 ? (
        <EmptyState title="Poucas lutas para mostrar evolução">É preciso ao menos duas lutas com estatísticas.</EmptyState>
      ) : (
        <EChart
          label="Gráfico de golpes significativos conectados e recebidos por luta"
          height={300}
          deps={[data]}
          build={(t) => ({
            grid: { left: 36, right: 12, top: 36, bottom: 28 },
            tooltip: {
              ...baseTooltip(t),
              formatter: (params: unknown) => {
                const ps = params as { dataIndex: number }[];
                const fl = data[ps[0]?.dataIndex ?? 0]!;
                const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
                return `<b>${esc(fl.opponent_name)}</b><br/>${esc(fmt.date(fl.date))}, ${esc(
                  outcomeLabel[fl.outcome].toLowerCase(),
                )}<br/>Conectados: ${fl.sig_strikes}<br/>Recebidos: ${fl.sig_strikes_against}`;
              },
            },
            legend: {
              top: 0,
              left: 0,
              icon: "roundRect",
              itemWidth: 10,
              itemHeight: 3,
              textStyle: { color: t.muted, fontFamily: t.font, fontSize: 12 },
            },
            xAxis: {
              type: "category",
              data: data.map((x) => (x.date ?? "").slice(0, 4)),
              ...baseAxis(t),
              splitLine: { show: false },
            },
            yAxis: { type: "value", ...baseAxis(t) },
            series: [
              {
                name: "Conectados",
                type: "line",
                data: data.map((x) => x.sig_strikes),
                symbol: "circle",
                symbolSize: 6,
                lineStyle: { width: 2, color: t.text },
                itemStyle: { color: t.text },
                emphasis: { focus: "series" },
              },
              {
                name: "Recebidos",
                type: "line",
                data: data.map((x) => x.sig_strikes_against),
                symbol: "circle",
                symbolSize: 6,
                lineStyle: { width: 1.5, color: t.faint, type: "dashed" },
                itemStyle: { color: t.faint },
                emphasis: { focus: "series" },
              },
            ],
          })}
        />
      )}
    </section>
  );
}

function bucket(m: string | null): "ko" | "sub" | "dec" | "other" {
  const u = (m ?? "").toUpperCase();
  if (u.startsWith("KO") || u.startsWith("TKO")) return "ko";
  if (u.startsWith("SUB")) return "sub";
  if (u.includes("DEC")) return "dec";
  return "other";
}

function Outcomes({ fights }: { fights: FightLine[] }) {
  const labels = { ko: "Nocaute", sub: "Finalização", dec: "Decisão", other: "Outros" } as const;
  const rows = (["win", "loss"] as const).map((o) => {
    const list = fights.filter((f) => f.outcome === o);
    const counts = { ko: 0, sub: 0, dec: 0, other: 0 };
    list.forEach((f) => counts[bucket(f.method)]++);
    return { o, total: list.length, counts };
  });
  const rounds = [1, 2, 3, 4, 5].map((r) => ({
    r,
    n: fights.filter((f) => f.round === r && bucket(f.method) !== "dec").length,
  }));
  const maxR = Math.max(1, ...rounds.map((x) => x.n));

  return (
    <section id="resultados" className="scroll-mt-24">
      <SectionHeader title="Como as lutas terminaram" description="Somente lutas no UFC registradas pela fonte." />
      <div className="grid gap-12 md:grid-cols-[3fr_2fr]">
        <div className="grid gap-6">
          {rows.map(({ o, total, counts }) => (
            <div key={o}>
              <div className="mb-2 flex items-baseline justify-between text-sm">
                <span className="font-semibold">{o === "win" ? "Vitórias" : "Derrotas"}</span>
                <span className="text-faint num">{total}</span>
              </div>
              {total === 0 ? (
                <p className="text-sm text-faint">Nenhuma.</p>
              ) : (
                <>
                  <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                    {(Object.keys(labels) as (keyof typeof labels)[]).map((k, i) =>
                      counts[k] ? (
                        <span
                          key={k}
                          className={o === "win" ? "bg-text" : "bg-faint"}
                          style={{ width: `${(counts[k] / total) * 100}%`, opacity: 1 - i * 0.25 }}
                        />
                      ) : null,
                    )}
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                    {(Object.keys(labels) as (keyof typeof labels)[])
                      .filter((k) => counts[k])
                      .map((k) => (
                        <li key={k}>
                          {labels[k]} <span className="text-text num">{counts[k]}</span>
                        </li>
                      ))}
                  </ul>
                </>
              )}
            </div>
          ))}
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Round do encerramento antes da decisão</h3>
          <ol className="flex h-28 items-end gap-2" aria-label="Encerramentos por round">
            {rounds.map(({ r, n }) => (
              <li key={r} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-xs text-muted num">{n}</span>
                <span
                  className="w-full rounded-t-xs bg-line"
                  style={{ height: `${Math.max(4, (n / maxR) * 72)}px` }}
                  aria-hidden="true"
                />
                <span className="text-xs text-faint">R{r}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function History({ fights }: { fights: FightLine[] }) {
  const [all, setAll] = useState(false);
  const sorted = [...fights].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const shown = all ? sorted : sorted.slice(0, 8);
  return (
    <section id="historico" className="scroll-mt-24">
      <SectionHeader title="Histórico no UFC" description={`${sorted.length} lutas registradas, da mais recente para a mais antiga.`} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-faint">
              <th scope="col" className="py-2.5 pr-4 font-medium">Resultado</th>
              <th scope="col" className="py-2.5 pr-4 font-medium">Adversário</th>
              <th scope="col" className="py-2.5 pr-4 font-medium">Método</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Round</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Golpes</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Quedas</th>
              <th scope="col" className="py-2.5 font-medium">Evento</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((x) => (
              <tr key={x.fight_id} className="border-b border-line-soft transition-colors hover:bg-hover">
                <td className="py-3 pr-4">
                  <span
                    className={`font-medium ${x.outcome === "win" ? "text-text" : x.outcome === "upcoming" ? "text-accent" : "text-muted"}`}
                  >
                    {outcomeLabel[x.outcome]}
                  </span>
                </td>
                <td className="py-3 pr-4">
                  {x.opponent_id ? <FighterLink id={x.opponent_id}>{x.opponent_name}</FighterLink> : x.opponent_name}
                </td>
                <td className="py-3 pr-4 text-muted">
                  {method(x.method)}
                  {x.method_detail && <span className="block text-xs text-faint">{x.method_detail}</span>}
                </td>
                <td className="py-3 pr-4 text-right num text-muted">
                  {x.round ? `${x.round}` : "—"}
                  {x.time && <span className="ml-1 text-faint">{x.time}</span>}
                </td>
                <td className="py-3 pr-4 text-right num">
                  {fmt.int(x.sig_strikes)}
                  <span className="text-faint"> / {fmt.int(x.sig_strikes_against)}</span>
                </td>
                <td className="py-3 pr-4 text-right num">
                  {fmt.int(x.takedowns)}
                  <span className="text-faint"> / {fmt.int(x.takedowns_against)}</span>
                </td>
                <td className="py-3 text-muted">
                  <span className="block max-w-[16rem] truncate">{x.event_name}</span>
                  <span className="block text-xs text-faint num">{fmt.date(x.date)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-faint">Golpes e quedas: do lutador / do adversário.</p>
      {sorted.length > 8 && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-4 h-9 rounded-sm border border-line px-4 text-sm font-medium transition-colors hover:bg-hover"
        >
          {all ? "Mostrar menos" : `Mostrar todas as ${sorted.length} lutas`}
        </button>
      )}
    </section>
  );
}

function Sources({ f }: { f: FighterProfile }) {
  return (
    <section id="fontes" className="scroll-mt-24">
      <SectionHeader title="Fontes e atualização" />
      <dl className="grid max-w-2xl grid-cols-[10rem_1fr] gap-y-3 text-sm">
        <dt className="text-faint">Fonte</dt>
        <dd>
          {{
            ufcstats: "UFCStats",
            ufcstats_mirror: "UFCStats, via espelho público em CSV",
            wikipedia: "Wikipédia",
            fixture: "Dados de demonstração",
          }[
            f.provenance.source_id
          ]}
          {f.provenance.source_url && (
            <a
              href={f.provenance.source_url.replace(/^http:\/\/(www\.)?ufcstats\.com/, "https://www.ufcstats.com")}
              rel="noopener noreferrer nofollow"
              target="_blank"
              className="ml-3 text-muted underline underline-offset-4 hover:text-text"
            >
              Ver página original
            </a>
          )}
        </dd>
        <dt className="text-faint">Atualizado em</dt>
        <dd className="num">{fmt.date(f.provenance.collected_at.slice(0, 10))}</dd>
        <dt className="text-faint">Assinatura do conteúdo</dt>
        <dd className="truncate font-normal text-muted num" title={f.provenance.content_sha256 ?? undefined}>
          {f.provenance.content_sha256 ? `sha256 ${f.provenance.content_sha256.slice(0, 16)}…` : "—"}
        </dd>
        <dt className="text-faint">Natureza</dt>
        <dd className="text-muted">
          Números marcados como <KindTag kind="objective" /> vêm da fonte; <KindTag kind="derived" /> são calculados pelo
          CornerLab conforme a <Link to="/metodologia" className="underline underline-offset-4 hover:text-text">metodologia</Link>.
        </dd>
      </dl>
    </section>
  );
}

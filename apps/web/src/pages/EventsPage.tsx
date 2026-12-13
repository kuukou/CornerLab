import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { api } from "@/data/api";
import type { Bout, EventSummary } from "@/data/schema";
import { useData } from "@/data/useData";
import { useEventAutoRefresh } from "@/data/useEventAutoRefresh";
import { useLiveEvent } from "@/data/useLiveEvent";
import { EventNightCenter } from "@/components/live/EventNightCenter";
import { daysUntil, fmt, method } from "@/lib/format";
import { BoutRow } from "@/components/fight/BoutRow";
import { TitleBelt, beltKind } from "@/components/fight/TitleBelt";
import { FighterIdentity, FighterNickname } from "@/components/fighter/FighterNickname";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { ChipGroup, EmptyState, PageSkeleton, Segmented } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { NoData } from "./HomePage";
import { LatestEventBriefing } from "@/components/events/LatestEventBriefing";

const lutas = (n: number) => `${n} ${n === 1 ? "luta" : "lutas"}`;

function mainResultSummary(e: EventSummary): string | null {
  const main = e.main;
  const result = main?.result;
  if (!main || !result) return null;
  let winner: string | null = null;
  if (result.winner_id === main.a_id && result.winner_id) winner = main.a_name;
  else if (result.winner_id === main.b_id && result.winner_id) winner = main.b_name;
  const headline = winner ? `${winner} venceu` :
    result.outcome === "draw" ? "Empate na luta principal" :
    result.outcome === "nc" ? "Luta principal sem resultado" : "Resultado principal publicado";
  const finish = result.method ? ` · ${method(result.method)}` : "";
  const round = result.round ? ` · R${result.round}${result.time ? ` ${result.time}` : ""}` : "";
  return headline + finish + round;
}

export function EventRow({ e, highlight = false }: { e: EventSummary; highlight?: boolean }) {
  const main = e.main;
  const d = e.status === "upcoming" ? daysUntil(e.date) : null;
  const resultSummary = e.status === "completed" ? mainResultSummary(e) : null;
  const when = d != null && d >= 0 ? d === 0 ? "Hoje" : d === 1 ? "Amanhã" : `Em ${d} dias` : null;
  return (
    <li className={`corner-interactive-surface relative min-w-0 overflow-hidden rounded-2xl border border-line ${highlight ? "corner-surface" : "bg-surface/70"}`}>
      {highlight && <span className="absolute inset-y-0 left-0 w-1 bg-accent" aria-hidden="true" />}
      <Link to={`/eventos/${e.id}`}
        className="corner-link-arrow group grid min-w-0 gap-3 p-4 transition-colors hover:bg-hover/60 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:p-5">
        <span className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-start sm:gap-1">
          <span className="num text-sm font-bold text-text sm:text-base">{fmt.date(e.date)}</span>
          {highlight && <span className="rounded-full border border-accent/25 bg-accent/10 px-2 py-0.5 text-2xs font-bold text-accent">Esta semana</span>}
          {!highlight && when && <span className="text-xs font-semibold text-muted">{when}</span>}
        </span>
        <span className="min-w-0">
          <span className="block break-words text-base font-extrabold leading-snug text-text">{e.name}</span>
          {main ? (
            <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug text-muted">
              <span className="size-1.5 shrink-0 rounded-full bg-side-a" aria-hidden="true" />
              <span className="min-w-0 font-semibold text-text"><FighterIdentity id={main.a_id} name={main.a_name} /></span>
              <span className="text-faint">×</span>
              <span className="min-w-0 font-semibold text-text"><FighterIdentity id={main.b_id} name={main.b_name} /></span>
              <span className="size-1.5 shrink-0 rounded-full bg-side-b" aria-hidden="true" />
            </span>
          ) : <span className="mt-2 block text-sm text-muted">Card a definir</span>}
          {e.status === "completed" && (
            <span className={`mt-2 block text-xs font-bold leading-relaxed ${resultSummary ? "text-positive" : "text-muted"}`}>
              {resultSummary ?? "Resultado da luta principal ainda não publicado"}
            </span>
          )}
          {e.location && <span className="mt-1 block truncate text-xs text-faint" title={e.location}>{e.location}</span>}
        </span>
        <span className="flex items-center justify-between gap-3 border-t border-line-soft pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
          <span className="whitespace-nowrap text-xs font-semibold text-muted num">
            {e.bout_count ? lutas(e.bout_count) : "Detalhes"}
          </span>
          <span className="corner-link-arrow-icon flex size-9 shrink-0 items-center justify-center rounded-lg border border-line-soft bg-raised text-accent">
            <Icon name="chevronRight" size={17} />
          </span>
        </span>
      </Link>
    </li>
  );
}

const PAGE = 30;
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
type Tab = "proximos" | "resultados";
type Kind = "" | "numerado" | "fight-night";

function kindOf(e: EventSummary): Kind {
  return /^UFC \d+/.test(e.name) ? "numerado" : "fight-night";
}

export function EventsPage() {
  const state = useData(api.events, "events");
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("aba") === "resultados" ? "resultados" : "proximos";
  const q = (params.get("q") ?? "").slice(0, 60);
  const year = params.get("ano") ?? "";
  const kind = (["numerado", "fight-night"].includes(params.get("tipo") ?? "") ? params.get("tipo") : "") as Kind;
  const [shown, setShown] = useState({ key: "", n: PAGE });
  const [briefedEventId, setBriefedEventId] = useState<string | null>(null);
  const viewKey = `${tab}|${q}|${year}|${kind}`;
  const limit = shown.key === viewKey ? shown.n : PAGE;

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") return <NoData />;

  const upcomingAll = state.data
    .filter((e) => e.status === "upcoming")
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const completedAll = state.data
    .filter((e) => e.status === "completed")
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.name.localeCompare(b.name));
  const nq = norm(q.trim());
  const matches = (e: EventSummary) =>
    (!nq || norm(`${e.name} ${e.main?.a_name ?? ""} ${e.main?.b_name ?? ""} ${e.location ?? ""}`).includes(nq)) &&
    (!kind || kindOf(e) === kind);
  const upcoming = upcomingAll.filter(matches);
  const completed = completedAll.filter((e) => matches(e) && (!year || e.date?.startsWith(year)));
  const years = [...new Set(completedAll.map((e) => e.date?.slice(0, 4)).filter((y): y is string => !!y))].sort((a, b) => b.localeCompare(a));
  const latestCompleted = completedAll[0] ?? null;
  const showLatestBriefing = tab === "resultados" && !q && !year && !kind && !!latestCompleted;
  const completedForList = showLatestBriefing && briefedEventId
    ? completed.filter((e) => e.id !== briefedEventId)
    : completed;
  const weekId = upcomingAll.find((e) => {
    const d = daysUntil(e.date);
    return d != null && d >= 0 && d <= 7;
  })?.id;
  const base = tab === "proximos" ? upcomingAll : completedAll;

  return (
    <div className="container-page pt-10 sm:pt-12">
      <div className="corner-screen-intro"><p className="corner-eyebrow mb-2 text-accent">CornerLab / Calendário</p><h1 className="corner-title text-[clamp(2.6rem,5vw,4rem)] font-extrabold">Eventos</h1>
      <p className="mt-2 text-muted measure">
        {upcomingAll.length} eventos anunciados e {completedAll.length} já realizados, com resultados oficiais.
      </p></div>

      <div className="relative z-20 -mx-5 mt-7 border-b border-line bg-bg/95 px-5 pb-3 pt-3 lg:sticky lg:top-16 lg:backdrop-blur-xl md:-mx-8 md:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Mostrar"
            value={tab}
            onChange={(t) => set({ aba: t === "proximos" ? "" : t, ano: "" })}
            options={[
              { value: "proximos", label: `Próximos ${upcomingAll.length}` },
              { value: "resultados", label: `Resultados ${completedAll.length}` },
            ]}
          />
          <label className="ml-auto flex min-h-12 w-full min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 transition-colors focus-within:border-accent sm:w-auto sm:min-w-[15rem] sm:max-w-xs">
            <Icon name="search" size={16} className="text-faint" />
            <span className="sr-only">Buscar evento ou lutador</span>
            <input
              type="search"
              value={q}
              maxLength={60}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Buscar evento, lutador ou cidade"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          <ChipGroup
            label="Tipo de evento"
            value={kind}
            onChange={(v) => set({ tipo: v })}
            options={[
              { value: "", label: "Todos", count: base.length },
              { value: "numerado", label: "Numerados", count: base.filter((e) => kindOf(e) === "numerado").length },
              { value: "fight-night", label: "Fight Night", count: base.filter((e) => kindOf(e) === "fight-night").length },
            ]}
          />
          {tab === "resultados" && (
            <ChipGroup
              label="Ano"
              value={year}
              onChange={(y) => set({ ano: y })}
              options={[
                { value: "", label: "Todos os anos" },
                ...years.map((y) => ({
                  value: y,
                  label: y,
                  count: completedAll.filter((e) => e.date?.startsWith(y)).length,
                })),
              ]}
            />
          )}
        </div>
      </div>

      {tab === "proximos" ? (
        upcoming.length ? (
          <ul className="mt-5 grid gap-3">
            {upcoming.map((e) => (
              <EventRow key={e.id} e={e} highlight={e.id === weekId} />
            ))}
          </ul>
        ) : (
          <div className="mt-8">
            <EmptyState icon="search" title={q || kind ? "Nenhum evento corresponde ao filtro" : "Nenhum evento anunciado no momento"}>
              {q || kind ? "Limpe a busca ou escolha outro tipo." : "Os cards anunciados são atualizados duas vezes por dia."}
            </EmptyState>
          </div>
        )
      ) : completed.length ? (
        <>
          {showLatestBriefing && latestCompleted && <LatestEventBriefing summary={latestCompleted} onFeaturedEventId={setBriefedEventId} />}
          {completedForList.length > 0 && (
            <>
              <ul className={showLatestBriefing ? "mt-5 grid gap-3" : "mt-2 grid gap-3"}>
                {completedForList.slice(0, limit).map((e) => (
                  <EventRow key={e.id} e={e} />
                ))}
              </ul>
              {completedForList.length > limit && (
                <button
                  type="button"
                  onClick={() => setShown({ key: viewKey, n: limit + PAGE })}
                  className="press mt-6 min-h-11 rounded-xl border border-line px-5 text-sm font-semibold hover:border-accent/40 hover:bg-hover"
                >
                  Mostrar mais eventos
                  <span className="ml-2 text-faint num">
                    {limit} de {completedForList.length}
                  </span>
                </button>
              )}
            </>
          )}
        </>
      ) : (
        <div className="mt-8">
          <EmptyState icon="search" title="Nenhum resultado corresponde ao filtro">
            Limpe a busca ou escolha outro ano.
          </EmptyState>
        </div>
      )}
    </div>
  );
}

function segments(bouts: Bout[]): [string | null, Bout[]][] {
  const out: [string | null, Bout[]][] = [];
  for (const b of bouts) {
    const last = out.at(-1);
    if (last && last[0] === (b.segment ?? null)) last[1].push(b);
    else out.push([b.segment ?? null, [b]]);
  }
  return out;
}

function segmentLabel(raw: string): string {
  const s = raw.toLowerCase();
  const tv = raw.match(/\(([^)]+)\)/)?.[1];
  const base = s.includes("early") ? "Preliminares iniciais" : s.includes("prelim") ? "Preliminares" : s.includes("main") ? "Card principal" : raw;
  return tv ? `${base} (${tv})` : base;
}

export function EventPage() {
  const { id = "" } = useParams();
  return <EventDetails key={id} id={id} />;
}

function EventDetails({ id }: { id: string }) {
  const [segmentIndex, setSegmentIndex] = useState(0);
  const state = useEventAutoRefresh(id);
  const e = state.status === "ready" ? state.data : null;
  const live = useLiveEvent(e);
  if (state.status === "loading") return <PageSkeleton />;
  if (!e) return (
    <div className="container-page pt-16">
      <EmptyState title="Evento não encontrado"
        action={<Link to="/eventos" className="text-sm font-semibold underline underline-offset-4">Ver todos os eventos</Link>} />
    </div>
  );

  const sections = segments(e.bouts);
  const selectedIndex = Math.min(segmentIndex, Math.max(0, sections.length - 1));
  const selected = sections[selectedIndex];
  const orderedBouts = [...e.bouts].sort((a, b) => a.order - b.order);
  const main = orderedBouts[0];
  const coMain = orderedBouts.length > 1 && orderedBouts[0]?.order !== orderedBouts[1]?.order ? orderedBouts[1] : null;
  const canCompareMain = !!main?.a_id && !!main?.b_id;
  const titleBouts = e.bouts.filter((b) => beltKind(e.name, b.a_name, b.b_name, b.title_fight, b.note) !== null).length;
  const finishedBouts = e.bouts.filter((b) => b.result !== null).length;

  return (
    <div className="container-page pt-7 sm:pt-10">
      <nav aria-label="Trilha" className="mb-5 flex min-w-0 items-center gap-2 text-xs font-medium text-muted sm:text-sm">
        <Link to="/eventos" className="hover:text-text">Eventos</Link>
        <Icon name="chevronRight" size={14} />
        <span className="min-w-0 truncate" title={e.name}>{e.name}</span>
      </nav>

      <section aria-label="Evento em destaque" className="corner-hero relative isolate overflow-hidden rounded-3xl border border-line px-5 pb-6 pt-7 shadow-[0_30px_85px_-65px_var(--c-accent)] sm:px-9 sm:pb-9 sm:pt-9">
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-[0.7rem] font-extrabold uppercase tracking-widest text-text">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
              Event Center
            </span>
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">
              {e.status === "upcoming" ? "Card anunciado" : "Evento concluído"}
            </span>
          </div>
          <h1 className="corner-title mt-5 max-w-4xl text-[clamp(2rem,5vw,4.5rem)] font-black leading-[1.03]">{e.name}</h1>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            <span>{e.date ? fmt.dateLong(e.date) : "Data a definir"}</span>
            {e.location && <span>{e.location}</span>}
          </p>

          {main && (
            <div className="mt-7 rounded-2xl border border-line-soft bg-bg/50 p-4 sm:mt-9 sm:p-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-extrabold uppercase tracking-[0.15em] text-accent">Luta principal</span>
                <TitleBelt eventName={e.name} first={main.a_name} second={main.b_name}
                  titleFight={main.title_fight} division={main.weight_class} note={main.note} />
              </div>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
                <div className="flex min-w-0 flex-col items-start gap-3">
                  <FighterPhoto id={main.a_id} name={main.a_name} size="poster" eager />
                  <p className="max-w-full break-words text-[clamp(1.05rem,3.3vw,2.25rem)] font-black leading-tight tracking-tight">{main.a_name}<FighterNickname id={main.a_id} className="mt-1 text-xs tracking-normal sm:text-sm" /></p>
                </div>
                <span aria-hidden="true" className="self-center rounded-full border border-accent/30 bg-bg/90 px-2.5 py-2 text-xs font-black tracking-wider text-accent shadow-lg sm:px-4 sm:py-3 sm:text-base">VS</span>
                <div className="flex min-w-0 flex-col items-end gap-3 text-right">
                  <FighterPhoto id={main.b_id} name={main.b_name} size="poster" eager />
                  <p className="max-w-full break-words text-[clamp(1.05rem,3.3vw,2.25rem)] font-black leading-tight tracking-tight">{main.b_name}<FighterNickname id={main.b_id} className="mt-1 text-xs tracking-normal sm:text-sm" /></p>
                </div>
              </div>
              {main.result && <p className="mt-5 text-center text-sm font-semibold text-muted">
                {main.result.winner_id === main.a_id ? main.a_name + " venceu" : main.result.winner_id === main.b_id ? main.b_name + " venceu" : "Resultado registrado"}
              </p>}
              <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-line-soft pt-5">
                {canCompareMain ? (
                  <Link to={"/comparar?a=" + main.a_id + "&b=" + main.b_id}
                    className="corner-action inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-6 text-sm font-extrabold text-on-accent hover:bg-accent-strong">
                    Abrir análise completa <Icon name="chevronRight" size={18} />
                  </Link>
                ) : <p className="text-sm text-muted">Análise individual indisponível: atletas ainda não identificados na base.</p>}
                <span className="text-xs text-muted">Estatísticas históricas verificadas · sem odds</span>
              </div>
            </div>
          )}

          {coMain && (
            <section aria-label="Co-main event" className="mt-4 rounded-xl border border-line-soft bg-surface/40 px-4 py-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-extrabold uppercase tracking-[.12em] text-faint">Co-main event</span>
                <TitleBelt eventName={e.name} first={coMain.a_name} second={coMain.b_name}
                  titleFight={coMain.title_fight} division={coMain.weight_class} note={coMain.note} />
              </div>
              <div className="mt-3 flex min-w-0 items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <FighterPhoto id={coMain.a_id} name={coMain.a_name} className="!size-10 !rounded-lg" />
                  <span className="min-w-0 text-xs font-bold sm:text-sm"><FighterIdentity id={coMain.a_id} name={coMain.a_name} /></span>
                </div>
                <span className="shrink-0 text-xs font-black text-faint">VS</span>
                <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                  <span className="min-w-0 text-xs font-bold sm:text-sm"><FighterIdentity id={coMain.b_id} name={coMain.b_name} /></span>
                  <FighterPhoto id={coMain.b_id} name={coMain.b_name} className="!size-10 !rounded-lg" />
                </div>
              </div>
              {coMain.a_id && coMain.b_id && (
                <Link to={`/comparar?a=${coMain.a_id}&b=${coMain.b_id}`}
                  className="mt-3 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  Analisar co-main <Icon name="chevronRight" size={14} />
                </Link>
              )}
            </section>
          )}

          <div className="mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-2 border-t border-line-soft pt-5">
            <p className="text-sm text-muted"><strong className="num text-lg font-black text-text">{e.bouts.length}</strong> lutas no card</p>
            {titleBouts > 0 && <p className="text-sm text-muted"><strong className="num font-bold text-text">{titleBouts}</strong> disputa{titleBouts !== 1 ? "s" : ""} de cinturão</p>}
            {e.status === "completed" && <p className="text-sm text-muted"><strong className="num font-bold text-text">{finishedBouts}</strong> resultados publicados</p>}
          </div>
        </div>
      </section>

      <EventNightCenter event={e} live={live} />

      {e.bouts.length === 0 ? (
        <div className="mt-10"><EmptyState title="Card ainda não anunciado">
          As lutas confirmadas serão exibidas aqui quando estiverem disponíveis na base.
        </EmptyState></div>
      ) : (
        <section className="mt-10" aria-labelledby="card-title">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="corner-eyebrow text-accent">Fight card</p>
              <h2 id="card-title" className="corner-title mt-1 text-2xl font-black sm:text-3xl">Explore os confrontos</h2>
            </div>
            <p className="text-xs text-muted">Selecione a luta para abrir o raio-X completo.</p>
          </div>
          {sections.length > 1 && (
            <div role="tablist" aria-label="Partes do card" className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-2">
              {sections.map(([segment, bouts], index) => (
                <button key={index} id={"event-tab-" + index} role="tab" type="button"
                  aria-selected={selectedIndex === index} aria-controls="event-card-panel"
                  onClick={() => setSegmentIndex(index)}
                  className={"press inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-bold " +
                    (selectedIndex === index ? "border-accent bg-accent text-on-accent" : "border-line bg-surface text-muted hover:border-accent/40 hover:text-text")}>
                  {segment ? segmentLabel(segment) : "Outras lutas"}
                  <span className="num text-xs opacity-70">{bouts.length}</span>
                </button>
              ))}
            </div>
          )}
          <div id="event-card-panel" role={sections.length > 1 ? "tabpanel" : undefined}
            aria-labelledby={sections.length > 1 ? "event-tab-" + selectedIndex : undefined} className="animate-expand">
            {selected && <ol aria-label={selected[0] ? segmentLabel(selected[0]) : "Card de lutas"} className="space-y-0">
              {selected[1].map((bout) => (
                <BoutRow key={bout.id} bout={bout} liveBout={live.bouts.get(bout.id)}
                  label={bout.order === 0 ? "Luta principal" : undefined} />
              ))}
            </ol>}
          </div>
          <p className="mt-6 max-w-3xl text-xs leading-relaxed text-faint">
            {e.status === "upcoming"
              ? "Card anunciado, sujeito a mudanças. Wikipédia e notícias de confirmação são indicadas nas fontes de cada luta."
              : "Resultados derivados do histórico publicado; em lutas concluídas, a fonte lista o vencedor primeiro."}
            {" "}Dados coletados em {fmt.date(e.provenance.collected_at.slice(0, 10))}.
          </p>
        </section>
      )}
    </div>
  );
}

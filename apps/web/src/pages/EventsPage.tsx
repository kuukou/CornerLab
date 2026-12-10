import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { api } from "@/data/api";
import type { Bout, EventSummary } from "@/data/schema";
import { useData } from "@/data/useData";
import { useLiveEvent } from "@/data/useLiveEvent";
import { daysUntil, fmt } from "@/lib/format";
import { BoutRow } from "@/components/fight/BoutRow";
import { ChipGroup, EmptyState, PageSkeleton, Segmented } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { NoData } from "./HomePage";

const lutas = (n: number) => `${n} ${n === 1 ? "luta" : "lutas"}`;

function EventRow({ e, highlight = false }: { e: EventSummary; highlight?: boolean }) {
  const main = e.main;
  const d = e.status === "upcoming" ? daysUntil(e.date) : null;
  return (
    <li className={`corner-fight-card relative border-b border-line-soft ${highlight ? "bg-surface" : ""}`}>
      {highlight && <span className="absolute inset-y-0 left-0 w-1 bg-accent" aria-hidden="true" />}
      <Link
        to={`/eventos/${e.id}`}
        className="grid gap-2 rounded-lg py-5 pl-4 pr-3 transition-colors hover:bg-hover sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-baseline sm:gap-6"
      >
        <span className="text-sm text-muted num">{e.date ? fmt.date(e.date) : "Data a definir"}</span>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="break-words text-md font-bold tracking-tight">{e.name}</span>
            {highlight && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-2xs font-semibold text-on-accent">Esta semana</span>
            )}
          </span>
          <span className="mt-0.5 block text-sm text-muted">
            {main ? `${main.a_name} vs ${main.b_name}` : <span className="text-faint">Card a definir</span>}
            {e.location && <span className="text-faint">, {e.location}</span>}
          </span>
        </span>
        <span className="text-sm text-faint num">
          {d != null && d >= 0
            ? `${d === 0 ? "Hoje" : d === 1 ? "Amanhã" : `Em ${d} dias`}${e.bout_count ? `, ${lutas(e.bout_count)}` : ""}`
            : e.bout_count
              ? lutas(e.bout_count)
              : ""}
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
  const completedAll = state.data.filter((e) => e.status === "completed");
  const nq = norm(q.trim());
  const matches = (e: EventSummary) =>
    (!nq || norm(`${e.name} ${e.main?.a_name ?? ""} ${e.main?.b_name ?? ""} ${e.location ?? ""}`).includes(nq)) &&
    (!kind || kindOf(e) === kind);
  const upcoming = upcomingAll.filter(matches);
  const completed = completedAll.filter((e) => matches(e) && (!year || e.date?.startsWith(year)));
  const years = [...new Set(completedAll.map((e) => e.date?.slice(0, 4)).filter((y): y is string => !!y))];
  const weekId = upcomingAll.find((e) => {
    const d = daysUntil(e.date);
    return d != null && d >= 0 && d <= 7;
  })?.id;
  const base = tab === "proximos" ? upcomingAll : completedAll;

  return (
    <div className="container-page pt-12">
      <h1 className="corner-title text-[clamp(2.6rem,5vw,4rem)] font-extrabold">Eventos</h1>
      <p className="mt-2 text-muted measure">
        {upcomingAll.length} eventos anunciados e {completedAll.length} já realizados, com resultados oficiais.
      </p>

      <div className="sticky top-15 z-20 -mx-5 mt-8 border-b border-line bg-bg/90 px-5 pb-3 pt-3 backdrop-blur-md md:-mx-8 md:px-8">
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
          <label className="ml-auto flex h-11 w-full min-w-0 flex-1 items-center gap-2 rounded-sm border border-line bg-surface px-3 transition-colors focus-within:border-text sm:w-auto sm:min-w-[15rem] sm:max-w-xs">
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
          <ul className="mt-2">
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
          <ul className="mt-2">
            {completed.slice(0, limit).map((e) => (
              <EventRow key={e.id} e={e} />
            ))}
          </ul>
          {completed.length > limit && (
            <button
              type="button"
              onClick={() => setShown({ key: viewKey, n: limit + PAGE })}
              className="press mt-6 h-10 rounded-sm border border-line px-4 text-sm font-medium hover:border-faint hover:bg-hover"
            >
              Mostrar mais eventos
              <span className="ml-2 text-faint num">
                {limit} de {completed.length}
              </span>
            </button>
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
  const state = useData(() => api.event(id), `event-${id}`);
  const e = state.status === "ready" ? state.data : null;
  const live = useLiveEvent(e);
  const eventSections = e ? segments(e.bouts) : [];
  const finishedBouts = e?.bouts.filter((bout) => bout.result !== null).length ?? 0;
  const titleBouts = e?.bouts.filter((bout) => bout.title_fight).length ?? 0;
  if (state.status === "loading") return <PageSkeleton />;
  if (!e)
    return (
      <div className="container-page pt-16">
        <EmptyState title="Evento não encontrado" action={<Link to="/eventos" className="text-sm font-medium underline underline-offset-4">Ver todos os eventos</Link>} />
      </div>
    );

  return (
    <div className="container-page pt-12">
      <nav aria-label="Trilha" className="mb-6 flex min-w-0 items-center gap-2 text-sm text-faint">
        <Link to="/eventos" className="shrink-0 hover:text-text">Eventos</Link>
        <span aria-hidden="true">/</span>
        <span className="min-w-0 truncate text-muted" title={e.name}>{e.name}</span>
      </nav>
      <h1 className="corner-title text-[clamp(2.4rem,4.8vw,4rem)] font-extrabold leading-tight">{e.name}</h1>
      <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-muted">
        <span className="first-letter:uppercase">{e.date ? fmt.dateLong(e.date) : "Data a definir"}</span>
        {e.location && <span>{e.location}</span>}
        <span>{e.status === "upcoming" ? "Agendado" : "Concluído"}</span>
      </p>

      {e.status === "upcoming" && (
        <div className="mt-6 rounded-xl border border-line bg-surface p-5" role="status" aria-live="polite">
          <p className="text-sm font-semibold">CornerLab Live</p>
          <p className="mt-1 text-sm text-muted">
            {live.status === "live"
              ? (live.bouts.size > 0 ? "Feed verificado e recente. Estatísticas observadas nos confrontos abaixo." : "Feed conectado; aguardando informações dos confrontos.")
              : live.status === "checking" ? "Verificando disponibilidade de dados ao vivo..."
              : live.status === "disabled" ? "Fonte ao vivo ainda não conectada. A programação e os resultados oficiais seguem no snapshot histórico."
              : live.status === "stale" ? "Feed sem atualização recente. Números temporariamente ocultos."
              : live.status === "mismatch" ? "Feed com divergência de identidade ou provedor. Números bloqueados."
              : live.status === "unofficial" ? "Dados ainda não oficiais. Números não exibidos como ao vivo."
              : "Feed indisponível. O card histórico permanece acessível."}
          </p>
          {live.status === "live" && live.bouts.size > 0 && (
            <p className="mt-2 text-xs font-semibold text-accent">AO VIVO · dados atualizados e validados</p>
          )}
          <p className="mt-2 text-xs text-faint">
            Sem feed autorizado, não há placar, relógio ou golpes em tempo real. O site não simula atualizações.
          </p>
        </div>
      )}

      {e.bouts.length > 0 && (
        <aside className="mt-7 rounded-xl border border-line-soft bg-surface/60 p-4 sm:p-5" aria-label="Resumo e navegação do card">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <p className="font-semibold"><span className="num text-lg">{e.bouts.length}</span> lutas no card</p>
            {titleBouts > 0 && <p className="text-muted">{titleBouts} disputa{titleBouts > 1 ? "s" : ""} de cinturão</p>}
            {e.status === "completed" && <p className="text-muted">{finishedBouts} resultados disponíveis</p>}
          </div>
          {eventSections.length > 1 && <nav aria-label="Navegar pelo card" className="mt-4 flex flex-wrap gap-2 border-t border-line-soft pt-4">
            {eventSections.map(([segment, bouts], index) => (
              <a key={index} href={"#card-segment-" + index} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-xs font-semibold text-muted hover:border-accent hover:bg-hover hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text">
                {segment ? segmentLabel(segment) : "Outras lutas"} <span className="ml-2 text-faint num">{bouts.length}</span>
              </a>
            ))}
          </nav>}
          <p className="mt-3 text-xs text-faint">Abra somente as análises que quiser explorar.{e.status === "upcoming" ? " O card pode mudar até o evento." : ""}</p>
        </aside>
      )}
      {e.bouts.length === 0 && (
        <div className="mt-12">
          <EmptyState title="Card ainda não anunciado">
            O evento já está no calendário, mas nenhuma luta foi confirmada. As lutas aparecem aqui assim que forem
            anunciadas, com a análise de cada uma.
          </EmptyState>
        </div>
      )}
      {eventSections.map(([segment, bouts], index) => (
        <section key={index} id={"card-segment-" + index} className="mt-12 scroll-mt-28">
          {segment && <h2 className="mb-3 text-sm font-semibold text-muted">{segmentLabel(segment)}</h2>}
          <ol className="border-t border-line">
            {bouts.map((b) => (
              <BoutRow key={b.id} bout={b} liveBout={live.bouts.get(b.id)} label={b.order === 0 ? "Luta principal" : undefined} />
            ))}
          </ol>
        </section>
      ))}
      <p className="mt-6 text-xs text-faint measure">
        {e.status === "upcoming"
          ? "Card anunciado, sujeito a mudanças. Estrutura do card pela Wikipédia; trocas de última hora confirmadas por notícias, com link em cada luta."
          : "Em lutas concluídas, a fonte lista o vencedor primeiro."}{" "}
        Atualizado em {fmt.date(e.provenance.collected_at.slice(0, 10))}.
      </p>
    </div>
  );
}

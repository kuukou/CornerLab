import { Link } from "react-router";
import { api } from "@/data/api";
import type { EventSummary, FightEvent, FighterProfile } from "@/data/schema";
import { useData } from "@/data/useData";
import { daysUntil, fmt, method, weightClass } from "@/lib/format";
import { MatchupTape } from "@/components/tape/MatchupTape";
import { Button, EmptyState, PageSkeleton, SectionHeader, TextLink } from "@/components/ui/primitives";
import { CardInsights } from "./home/CardInsights";
import { BoutRow, resultLine } from "@/components/fight/BoutRow";

function lastName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ") : name;
}

function countdown(iso: string | null) {
  const d = daysUntil(iso);
  if (d == null) return null;
  if (d === 0) return "Hoje";
  if (d === 1) return "Amanhã";
  if (d > 1) return `Em ${d} dias`;
  return null;
}

export function HomePage() {
  const index = useData(api.events, "events");

  if (index.status === "loading") return <PageSkeleton />;
  if (index.status === "error") return <NoData />;

  const upcoming = index.data
    .filter((e) => e.status === "upcoming")
    .sort((x, y) => (x.date ?? "").localeCompare(y.date ?? ""));
  const completed = index.data.filter((e) => e.status === "completed");
  const featured = upcoming[0] ?? completed[0];
  const recent = completed.filter((e) => e.id !== featured?.id).slice(0, 6);

  if (!featured) return <NoData />;
  return <FeaturedEvent summary={featured} recent={recent} upcoming={upcoming.filter((e) => e.id !== featured.id)} />;
}

/** Faixa dos próximos eventos: datas grandes, nome e luta principal (ou card a definir). */
function UpcomingStrip({ events }: { events: EventSummary[] }) {
  if (!events.length) return null;
  const month = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
  return (
    <section aria-labelledby="proximos" className="border-b border-line-soft">
      <div className="container-page py-8">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 id="proximos" className="text-sm font-semibold text-muted">
            Depois deste
          </h2>
          <TextLink to="/eventos">Calendário completo</TextLink>
        </div>
        <ol className="no-scrollbar fade-x -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
          {events.map((e) => {
            const d = e.date ? new Date(`${e.date}T00:00:00Z`) : null;
            return (
              <li key={e.id} className="w-72 shrink-0 snap-start">
                <Link
                  to={`/eventos/${e.id}`}
                  className="press group flex h-full gap-4 rounded-md border border-line-soft p-4 hover:border-line hover:bg-hover"
                >
                  <span className="w-11 shrink-0 text-center">
                    <span className="block text-2xl font-bold leading-none num wdth-condensed">
                      {d ? d.getUTCDate() : "—"}
                    </span>
                    <span className="mt-1 block text-xs text-faint">{d ? month.format(d).replace(".", "") : ""}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-sm font-medium leading-snug group-hover:text-text">{e.name}</span>
                    <span className="mt-1 block truncate text-xs text-muted">
                      {e.main ? `${e.main.a_name} vs ${e.main.b_name}` : "Card a definir"}
                    </span>
                    <span className="mt-1 block text-xs text-faint num">
                      {e.bout_count ? `${e.bout_count} lutas anunciadas` : (e.location ?? "")}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function FeaturedEvent({
  summary,
  recent,
  upcoming,
}: {
  summary: EventSummary;
  recent: EventSummary[];
  upcoming: EventSummary[];
}) {
  const event = useData(() => api.event(summary.id), `event-${summary.id}`);
  if (event.status === "loading") return <PageSkeleton />;
  if (event.status === "error") return <NoData />;
  return (
    <>
      <EventHero event={event.data} />
      <UpcomingStrip events={upcoming} />
      <div className="container-page mt-20 grid gap-20 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <div className="min-w-0">
          <EventCard event={event.data} />
          {recent.length > 0 && <RecentResults events={recent} />}
        </div>
        <aside className="min-w-0">
          <CardInsights event={event.data} />
        </aside>
      </div>
    </>
  );
}

function EventHero({ event }: { event: FightEvent }) {
  const main = event.bouts[0];
  const upcoming = event.status === "upcoming";
  const key = main ? `${main.a_id}-${main.b_id}` : "none";
  const pair = useData<[FighterProfile, FighterProfile] | null>(
    () =>
      main?.a_id && main.b_id
        ? Promise.all([api.fighter(main.a_id), api.fighter(main.b_id)])
        : Promise.resolve(null),
    key,
  );
  const when = upcoming ? countdown(event.date) : null;

  return (
    <section aria-labelledby="evento-destaque" className="border-b border-line-soft">
      <div className="container-page pb-14 pt-12 sm:pt-16">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm text-muted">
          <span className="font-medium text-accent">{upcoming ? "Próximo evento" : "Último evento"}</span>
          <span className="first-letter:uppercase">{fmt.dateLong(event.date)}</span>
          {event.location && <span>{event.location}</span>}
          {when && <span className="num text-text">{when}</span>}
        </div>
        <h1 id="evento-destaque" className="mt-3 text-lg font-medium text-muted wdth-semi">
          <Link to={`/eventos/${event.id}`} className="hover:text-text">
            {event.name}
          </Link>
        </h1>

        {main && (
          <div className="mt-8">
            <p className="sr-only">
              Luta principal: {main.a_name} contra {main.b_name}
            </p>
            <div aria-hidden="true" className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-end sm:gap-8">
              <span className="min-w-0 text-display font-extrabold uppercase tracking-tight wdth-condensed">
                {lastName(main.a_name)}
                <span className="mt-3 block h-1 w-16 bg-side-a" />
              </span>
              <span className="text-center text-sm text-faint sm:pb-6">vs</span>
              <span className="min-w-0 text-right text-display font-extrabold uppercase tracking-tight wdth-condensed">
                {lastName(main.b_name)}
                <span className="ml-auto mt-3 block h-1 w-16 bg-side-b" />
              </span>
            </div>
            <div className="mt-4 text-center text-sm text-muted">
              {weightClass(main.weight_class)}
              {main.title_fight && ", disputa de cinturão"}
            </div>
            {!upcoming && resultLine(main) && (
              <p className="mt-2 text-center text-md font-medium">{resultLine(main)}</p>
            )}

            <div className="mx-auto mt-12 max-w-3xl">
              {!upcoming && (
                <p className="mb-4 text-center text-xs text-faint">
                  Números de carreira no UFC atualizados até o snapshot mais recente, incluindo esta luta.
                </p>
              )}
              {pair.status === "ready" && pair.data ? (
                <MatchupTape a={pair.data[0]} b={pair.data[1]} variant="compact" />
              ) : pair.status === "error" || (pair.status === "ready" && !pair.data) ? (
                <p className="text-center text-sm text-muted">
                  Um dos lutadores ainda não tem histórico no UFC na base, então não há comparação estatística.
                </p>
              ) : (
                <div className="h-80 skeleton rounded-md" aria-hidden="true" />
              )}
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {main.a_id && main.b_id && (
                <Button to={`/comparar?a=${main.a_id}&b=${main.b_id}`}>Abrir comparação completa</Button>
              )}
              <Button to={`/eventos/${event.id}`} variant="quiet">
                Ver card completo
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function EventCard({ event }: { event: FightEvent }) {
  return (
    <section aria-labelledby="card">
      <SectionHeader
        id="card"
        title="Card do evento"
        description={
          event.status === "upcoming"
            ? "Lutas anunciadas, da principal às preliminares. Abra a análise para comparar os dois lados com os dados da base."
            : "Resultados oficiais. Abra a análise de qualquer luta para ver os números de carreira dos dois lados."
        }
        action={<TextLink to={`/eventos/${event.id}`}>Página do evento</TextLink>}
      />
      <ol className="border-t border-line">
        {event.bouts.map((b) => (
          <BoutRow key={b.id} bout={b} />
        ))}
      </ol>
    </section>
  );
}

function RecentResults({ events }: { events: EventSummary[] }) {
  return (
    <section aria-labelledby="resultados" className="mt-20">
      <SectionHeader id="resultados" title="Eventos anteriores" action={<TextLink to="/eventos">Todos os eventos</TextLink>} />
      <ul className="border-t border-line">
        {events.map((e) => {
          const main = e.main;
          const winner = main?.result?.winner_id
            ? main.result.winner_id === main.a_id
              ? main.a_name
              : main.b_name
            : null;
          return (
            <li key={e.id} className="border-b border-line-soft">
              <Link
                to={`/eventos/${e.id}`}
                className="grid gap-1 py-4 transition-colors hover:bg-hover sm:grid-cols-[8.5rem_1fr] sm:px-2"
              >
                <span className="text-xs text-faint num">{fmt.date(e.date)}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{e.name}</span>
                  {main?.result && (
                    <span className="mt-0.5 block text-sm text-muted">
                      {winner ? `${winner} venceu` : main.result.outcome === "draw" ? "Empate" : "Sem resultado"}
                      {main.result.method && ` por ${method(main.result.method).toLowerCase()}`}
                      {main.result.round && `, round ${main.result.round}`}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function NoData() {
  return (
    <div className="container-page pt-16">
      <h1 className="mb-6 text-3xl font-bold tracking-tight wdth-condensed">CornerLab</h1>
      <EmptyState title="Os dados não estão disponíveis agora">
        Nenhum snapshot validado foi publicado nesta versão do site. Tente novamente mais tarde.
      </EmptyState>
    </div>
  );
}

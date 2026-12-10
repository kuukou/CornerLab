import { Link } from "react-router";
import { brtTime, estimatedFightWindow, eventSchedule } from "@/data/eventTiming";
import { api } from "@/data/api";
import type { EventSummary, FightEvent } from "@/data/schema";
import { useData } from "@/data/useData";
import { daysUntil, fmt, method, weightClass } from "@/lib/format";
import { EmptyState, PageSkeleton, SectionHeader, TextLink } from "@/components/ui/primitives";
import { CardInsights } from "./home/CardInsights";
import { Icon } from "@/components/ui/Icon";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { FavoriteAlerts } from "@/components/fighter/FavoriteAlerts";
import { LiveOverview } from "@/components/live/LiveOverview";
import { EventCountdown } from "@/components/live/EventCountdown";

function countdown(iso: string | null) {
  const d = daysUntil(iso);
  if (d == null) return null;
  if (d === 0) return "Hoje";
  if (d === 1) return "Amanhã";
  if (d > 1) return `Em ${d} dias`;
  return null;
}

const sortUpcoming = (a: EventSummary, b: EventSummary) =>
  (a.date ?? "9999").localeCompare(b.date ?? "9999");

export function HomePage() {
  const index = useData(api.events, "events");

  if (index.status === "loading") return <PageSkeleton />;
  if (index.status === "error") return <NoData />;

  const upcoming = index.data.filter((e) => e.status === "upcoming").sort(sortUpcoming);
  const completed = index.data.filter((e) => e.status === "completed");
  const featured = upcoming[0] ?? completed[0];
  if (!featured) return <NoData />;
  const recent = completed.filter((e) => e.id !== featured.id).slice(0, 6);

  return (
    <>
      <section aria-label="Calendário" className="relative overflow-hidden border-b border-line-soft">
        <div className="container-page grid gap-8 py-9 sm:py-12 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-10">
          <FeaturedPanel e={featured} />
          <UpcomingList events={upcoming.filter((e) => e.id !== featured.id)} />
        </div>
      </section>
      <FavoriteAlerts />
      <FeaturedCard summary={featured} recent={recent} />
    </>
  );
}

function lastName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ") : name;
}

/** Evento em destaque: o da semana (ou o próximo), com a luta principal em evidência. */
function FeaturedPanel({ e }: { e: EventSummary }) {
  const upcoming = e.status === "upcoming";
  const days = upcoming ? daysUntil(e.date) : null;
  const thisWeek = days != null && days >= 0 && days <= 7;
  const tag = !upcoming ? "Último evento" : thisWeek ? "Esta semana" : "Próximo evento";
  const main = e.main;
  const schedule = upcoming ? eventSchedule(e.name, e.date) : null;
  return (
    <article className="interactive-panel corner-hero corner-reveal relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-[0_28px_70px_-45px_var(--c-accent)] sm:p-9">
      <span className="corner-accent-line absolute inset-y-0 left-0 w-1" aria-hidden="true" />
      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-2 rounded-full border border-accent/35 bg-side-a-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-text"><span className="corner-pulse size-1.5 rounded-full bg-accent" aria-hidden="true" />{tag}</span>
        <span className="text-muted first-letter:uppercase">{e.date ? fmt.dateLong(e.date) : "Data a definir"}</span>
        {upcoming && countdown(e.date) && <span className="num font-medium">{countdown(e.date)}</span>}
      </div>
      <p className="corner-eyebrow relative mt-7 text-accent">Em destaque</p>
      <h1 className="corner-title relative mt-2 max-w-2xl text-[clamp(2rem,3.5vw,3.3rem)] font-extrabold leading-[1.08]">
        <Link to={`/eventos/${e.id}`} className="hover:underline">
          {e.name}
        </Link>
      </h1>
      {e.location && <p className="relative mt-3 text-sm text-muted">{e.location}</p>}
      {upcoming && (
        <div className="relative mt-4 text-xs text-muted">
          {schedule ? (
            <p><span className="font-semibold text-text">Início: {brtTime(schedule.eventStartUtc)}</span> · Card principal: {brtTime(schedule.mainCardStartUtc)} (Brasília) <a className="underline underline-offset-2 hover:text-text" href={schedule.source} target="_blank" rel="noreferrer">Fonte: UFC</a></p>
          ) : <p>Horário oficial ainda não disponível na base.</p>}
          {schedule && <p className="mt-1"><EventCountdown schedule={schedule} /></p>}
        </div>
      )}

      {main && (
        <>
          <p className="sr-only">
            Luta principal: {main.a_name} contra {main.b_name}
          </p>
          <div className="relative mt-9 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-1.5 sm:gap-6">
            <div className="flex min-w-0 flex-col items-start gap-3">
              <FighterPhoto id={main.a_id} name={main.a_name} size="poster" eager className="corner-photo" />
              <span className="min-w-0 max-w-full break-normal text-[clamp(1rem,3.7vw,2.75rem)] font-extrabold uppercase leading-[1.08] tracking-tight [overflow-wrap:normal] wdth-semi sm:text-[clamp(1.45rem,3.4vw,2.75rem)]">
                {lastName(main.a_name)}
                <span className="mt-2 block h-1 w-12 bg-side-a" />
              </span>
            </div>
            <span aria-hidden="true" className="mb-10 self-center rounded-full border border-line bg-bg/60 px-3 py-2 text-xs font-black tracking-widest text-accent shadow-lg">VS</span>
            <div className="flex min-w-0 flex-col items-end gap-3 text-right">
              <FighterPhoto id={main.b_id} name={main.b_name} size="poster" eager />
              <span className="min-w-0 break-words text-[clamp(1.45rem,3.4vw,2.75rem)] font-extrabold uppercase leading-[1.04] tracking-tight wdth-semi">
                {lastName(main.b_name)}
                <span className="ml-auto mt-2 block h-1 w-12 bg-side-b" />
              </span>
            </div>
          </div>
          <p className="corner-reading mt-4 text-sm text-muted">
            Luta principal, {weightClass(main.weight_class).toLowerCase()}
            {main.title_fight && ", disputa de cinturão"}
            {e.bout_count > 1 && <span className="num">. {e.bout_count} lutas no card</span>}
          </p>
          {schedule && e.bout_count > 0 && <p className="mt-2 text-xs text-muted">Previsão da luta principal: <span className="num font-semibold text-text">{estimatedFightWindow(schedule, 0, e.bout_count)}</span> (Brasília) · horário aproximado.</p>}
          {main.result && (
            <p className="mt-1 text-sm font-medium">
              {main.result.winner_id === main.a_id ? main.a_name : main.result.winner_id === main.b_id ? main.b_name : "Sem vencedor"}
              {main.result.winner_id && " venceu"}
              {main.result.method && ` por ${method(main.result.method).toLowerCase()}`}
            </p>
          )}
        </>
      )}
      <div className="relative mt-9 flex flex-wrap items-start gap-3">
        <Link
          to={`/eventos/${e.id}`}
          className="corner-action press inline-flex min-h-12 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold text-on-accent shadow-lg shadow-accent/15 hover:bg-accent-strong"
        >
          {upcoming ? "Explorar card completo" : "Explorar resultados"}
          <Icon name="chevronRight" size={18} />
        </Link>
        {main?.a_id && main.b_id && (
          <Link
            to={`/comparar?a=${main.a_id}&b=${main.b_id}`}
            className="corner-action press inline-flex min-h-12 items-center gap-2 rounded-xl border border-accent/45 bg-accent/10 px-5 text-sm font-bold text-text hover:bg-accent/20"
          >
            Fight IQ da luta principal <Icon name="chevronRight" size={17} />
          </Link>
        )}
      </div>
    </article>
  );
}

/** Lista compacta dos demais eventos anunciados, em ordem de data. */
function UpcomingList({ events }: { events: EventSummary[] }) {
  const month = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
  return (
    <section aria-labelledby="proximos" className="flex flex-col corner-reveal corner-reveal-delay">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="proximos" className="text-md font-semibold">
          Próximos eventos
        </h2>
        <TextLink to="/eventos">Calendário completo</TextLink>
      </div>
      {events.length === 0 ? (
        <p className="text-sm text-muted">Nenhum outro evento anunciado por enquanto.</p>
      ) : (
        <ol className="border-t border-line">
          {events.slice(0, 6).map((e) => {
            const d = e.date ? new Date(`${e.date}T00:00:00Z`) : null;
            return (
              <li key={e.id} className="corner-list-item border-b border-line-soft">
                <Link to={`/eventos/${e.id}`} className="corner-interactive-surface group flex min-h-17 items-center gap-4 rounded-xl border border-transparent px-3 py-3 transition-colors hover:bg-hover">
                  <span className="w-10 shrink-0 text-center">
                    <span className="block text-xl font-bold leading-none num wdth-condensed">{d ? d.getUTCDate() : "—"}</span>
                    <span className="mt-0.5 block text-2xs text-faint">{d ? month.format(d).replace(".", "") : "a definir"}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold tracking-tight">{e.name}</span>
                    <UpcomingSecondary e={e} />
                  </span>
                  <Icon name="chevronRight" size={16} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      {events.length > 6 && (
        <p className="mt-3 text-xs text-faint num">E mais {events.length - 6} no calendário completo.</p>
      )}
    </section>
  );
}

function UpcomingSecondary({ e }: { e: EventSummary }) {
  return (
    <span className="block truncate text-xs text-muted">
      {e.main ? e.main.a_name + " vs " + e.main.b_name : "Card a confirmar"}
    </span>
  );
}

function FeaturedCard({ summary, recent }: { summary: EventSummary; recent: EventSummary[] }) {
  const event = useData(() => api.event(summary.id), `event-${summary.id}`);
  if (event.status === "loading") return <PageSkeleton />;
  if (event.status === "error") return null;
  return (
    <div className="container-page mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
      <div className="min-w-0">
        <LiveOverview event={event.data} />
        <EventCard event={event.data} />
        {recent.length > 0 && <RecentResults events={recent} />}
      </div>
      <aside className="min-w-0">
        <CardInsights event={event.data} />
      </aside>
    </div>
  );
}

function EventCard({ event }: { event: FightEvent }) {
  const schedule = event.status === "upcoming" ? eventSchedule(event.name, event.date) : null;
  const highlighted = event.bouts.slice(0, 3);
  return (
    <section aria-labelledby="card" className="mt-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="corner-eyebrow text-accent">FIGHT CARD / DESTAQUES</p>
          <h2 id="card" className="corner-title mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            {event.status === "upcoming" ? "Confrontos para acompanhar" : "Duelos em destaque"}
          </h2>
          <p className="mt-2 text-sm text-muted">Escolha uma luta e abra o dossiê sem passar por uma lista de painéis.</p>
        </div>
        <Link to={"/eventos/" + event.id}
          className="corner-action inline-flex min-h-11 items-center gap-2 rounded-xl border border-accent/45 bg-accent/10 px-4 text-sm font-bold text-text hover:bg-accent/20">
          Explorar card completo <Icon name="chevronRight" size={17} />
        </Link>
      </div>
      {schedule && (
        <p className="mb-5 text-xs text-muted">
          Início anunciado: <span className="font-semibold text-text">{brtTime(schedule.eventStartUtc)}</span> ·
          Card principal: {brtTime(schedule.mainCardStartUtc)} (Brasília). A ordem pode mudar durante o evento.
        </p>
      )}
      {highlighted.length ? (
        <div className="grid gap-3 md:grid-cols-3">
          {highlighted.map((bout, index) => {
            const canAnalyze = !!bout.a_id && !!bout.b_id;
            const destination = canAnalyze
              ? "/comparar?a=" + bout.a_id + "&b=" + bout.b_id
              : "/eventos/" + event.id;
            return (
              <Link key={bout.id} to={destination}
                className="corner-interactive-surface corner-surface group flex min-w-0 flex-col justify-between rounded-2xl border border-line px-5 py-5 hover:bg-raised/70">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-2xs font-bold uppercase tracking-[0.12em] text-faint">
                    <span>{index === 0 ? "Luta principal" : index === 1 ? "Co-main event" : "Luta " + (index + 1)}</span>
                    {bout.title_fight && <span className="text-accent">Cinturão</span>}
                  </div>
                  <div className="mt-7 space-y-1.5 text-[clamp(1.15rem,2.2vw,1.75rem)] font-black uppercase leading-[1.05] tracking-tight wdth-condensed">
                    <p className="break-words text-text">{bout.a_name}</p>
                    <span className="block text-xs font-black tracking-widest text-accent">VS</span>
                    <p className="break-words text-text">{bout.b_name}</p>
                  </div>
                  <p className="mt-4 text-xs text-muted">{weightClass(bout.weight_class)}</p>
                </div>
                <div className="mt-7 flex items-center justify-between gap-3 border-t border-line-soft pt-4 text-sm font-bold">
                  <span>{canAnalyze ? "Abrir análise completa" : "Ver card do evento"}</span>
                  <Icon name="chevronRight" size={18} className="shrink-0 text-accent transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      ) : <p className="rounded-xl border border-line p-6 text-sm text-muted">Card a confirmar.</p>}
      {event.bouts.length > highlighted.length && (
        <p className="mt-4 text-xs text-faint">{event.bouts.length - highlighted.length} outros confrontos disponíveis no Event Center.</p>
      )}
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
                className="corner-interactive-surface grid gap-1 rounded-xl px-3 py-4 transition-colors hover:bg-hover sm:grid-cols-[8.5rem_1fr]"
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

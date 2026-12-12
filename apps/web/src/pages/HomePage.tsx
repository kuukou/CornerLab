import { Link } from "react-router";
import { brtTime, estimatedFightWindow, eventSchedule } from "@/data/eventTiming";
import { api } from "@/data/api";
import type { EventSummary, FightEvent } from "@/data/schema";
import { useData } from "@/data/useData";
import { useEventAutoRefresh } from "@/data/useEventAutoRefresh";
import { daysUntil, fmt, method, weightClass } from "@/lib/format";
import { EmptyState, PageSkeleton, SectionHeader, TextLink } from "@/components/ui/primitives";
import { CardInsights } from "./home/CardInsights";
import { Icon } from "@/components/ui/Icon";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { FavoriteAlerts } from "@/components/fighter/FavoriteAlerts";
import { LiveOverview } from "@/components/live/LiveOverview";
import { ApiSportsReadiness } from "@/components/live/ApiSportsReadiness";
import { EventCountdown } from "@/components/live/EventCountdown";
import { FeaturedEventContext, verifiedMainTitle } from "./home/FeaturedEventContext";
import { SummaryTitleBelt } from "@/components/fight/TitleBelt";
import { InlineFightIQ } from "@/components/fight/InlineFightIQ";
import { FighterIdentity, FighterNickname } from "@/components/fighter/FighterNickname";

const sortUpcoming = (a: EventSummary, b: EventSummary) =>
  (a.date ?? "9999").localeCompare(b.date ?? "9999");

export function HomePage() {
  const index = useData(api.events, "events");

  if (index.status === "loading") return <PageSkeleton />;
  if (index.status === "error") return <NoData />;

  const upcoming = index.data.filter((e) => e.status === "upcoming").sort(sortUpcoming);
  const completed = index.data.filter((e) => e.status === "completed").sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const featured = upcoming[0] ?? completed[0];
  if (!featured) return <NoData />;
  const recent = completed.filter((e) => e.id !== featured.id).slice(0, 6);

  return (
    <>
      <section aria-label="Agenda de lutas" className="relative border-b border-line-soft">
        <div className="container-page pb-9 pt-6 sm:pb-12 sm:pt-9">
          <FeaturedPanel e={featured} />
        </div>
      </section>
      <QuickAccess />
      <ApiSportsReadiness />
      <FavoriteAlerts />
      <FeaturedCard summary={featured} recent={recent} upcoming={upcoming.filter((e) => e.id !== featured.id)} />
    </>
  );
}

function lastName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ") : name;
}

/** Evento em destaque: o da semana (ou o próximo), com a luta principal em evidência. */
export function FeaturedPanel({ e }: { e: EventSummary }) {
  const upcoming = e.status === "upcoming";
  const days = upcoming ? daysUntil(e.date) : null;
  const thisWeek = days != null && days >= 0 && days <= 7;
  const tag = !upcoming ? "Último evento" : thisWeek ? "Esta semana" : "Próximo evento";
  const main = e.main;
  const schedule = upcoming ? eventSchedule(e.name, e.date) : null;
  const verifiedTitle = verifiedMainTitle(e);

  return (
    <article aria-label="Evento em destaque" className="corner-hero corner-screen-intro relative overflow-hidden rounded-3xl border border-line shadow-[0_24px_55px_-44px_rgb(0_0_0/.55)]">
      <div className="absolute inset-x-0 top-0 grid h-1 grid-cols-2 overflow-hidden lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]" aria-hidden="true">
        <span className="bg-side-a" /><span className="bg-side-b" />
      </div>
      <div className="relative grid min-w-0 lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]">
        <div className="flex min-w-0 flex-col p-6 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex min-h-7 items-center rounded-full border border-line bg-raised px-3 font-bold text-text">{tag}</span>
            <span className="font-medium text-muted">{e.date ? fmt.dateLong(e.date) : "Data a definir"}</span>
          </div>
          <p className="corner-eyebrow mt-9 text-accent">Evento em destaque</p>
          <h1 className="corner-title mt-2 break-words text-[clamp(2rem,4vw,3.8rem)] font-black leading-[1.02]">
            <Link to={`/eventos/${e.id}`} className="rounded-md hover:text-accent focus-visible:outline-offset-4">{e.name}</Link>
          </h1>
          {main?.a_id && main.b_id && (
            <div className="mt-4">
              <InlineFightIQ aId={main.a_id} bId={main.b_id}
                aName={main.a_name} bName={main.b_name} variant="hero" />
            </div>
          )}
          {e.location && <p className="mt-3 text-sm text-muted">{e.location}</p>}
          {main && (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <SummaryTitleBelt event={e} />
              {e.bout_count > 0 && <span className="num text-xs text-faint">{e.bout_count} lutas no card</span>}
            </div>
          )}
          {schedule && (
            <div className="mt-4 space-y-1 text-xs leading-relaxed text-muted">
              <p>Início: <span className="font-semibold text-text">{brtTime(schedule.eventStartUtc)}</span> · Card principal: {brtTime(schedule.mainCardStartUtc)} (Brasília). <a className="underline underline-offset-2 hover:text-text" href={schedule.source} target="_blank" rel="noreferrer">Fonte: UFC</a></p>
              <EventCountdown schedule={schedule} />
              {e.bout_count > 0 && <p>Previsão da luta principal: <span className="num font-semibold text-text">{estimatedFightWindow(schedule, 0, e.bout_count)}</span> (Brasília) · horário aproximado.</p>}
            </div>
          )}
          {upcoming && !schedule && <p className="mt-4 text-xs text-muted">Horário oficial ainda não disponível na base.</p>}
          {main?.result && (
            <p className="mt-3 text-sm font-semibold text-text">
              {main.result.winner_id === main.a_id ? main.a_name : main.result.winner_id === main.b_id ? main.b_name : "Sem vencedor"}
              {main.result.winner_id && " venceu"}{main.result.method && ` por ${method(main.result.method).toLowerCase()}`}
            </p>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-3 lg:mt-auto lg:pt-8">
            <Link to={`/eventos/${e.id}`}
              className="corner-action press inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-on-accent hover:bg-accent-strong">
              {upcoming ? "Explorar card" : "Ver resultados"}
              <Icon name="chevronRight" size={17} />
            </Link>
            {main?.a_id && main.b_id && (
              <Link to={`/comparar?a=${main.a_id}&b=${main.b_id}`}
                aria-label="Análise Fight IQ"
                className="corner-action inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-4 text-xs font-bold text-muted hover:border-accent/40 hover:text-text">
                Análise Fight IQ completa <Icon name="chevronRight" size={15} />
              </Link>
            )}
          </div>
        </div>
        <div className="relative flex min-w-0 flex-col justify-center border-t border-line-soft bg-raised/20 px-5 pb-8 pt-7 sm:px-8 sm:py-9 lg:border-l lg:border-t-0 lg:px-7">
          {main ? (
            <>
              <p className="mb-5 text-center text-xs font-bold uppercase tracking-[.16em] text-faint">Luta principal{verifiedTitle ? " · BMF" : ""}</p>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-4">
                <div className="min-w-0">
                  <FighterPhoto id={main.a_id} name={main.a_name} size="poster" eager className="corner-photo mx-auto w-full" />
                  <p className="mt-4 break-words text-center text-[clamp(1.05rem,2.5vw,2rem)] font-black uppercase leading-[1.08] tracking-tight wdth-condensed">{lastName(main.a_name)}<FighterNickname id={main.a_id} className="mt-1 text-xs normal-case tracking-normal" /></p>
                  <span className="mx-auto mt-3 block h-0.5 w-12 rounded-full bg-side-a" />
                </div>
                <span aria-hidden="true" className="mt-10 flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-black tracking-wide text-faint sm:mt-14">VS</span>
                <div className="min-w-0">
                  <FighterPhoto id={main.b_id} name={main.b_name} size="poster" eager className="corner-photo mx-auto w-full" />
                  <p className="mt-4 break-words text-center text-[clamp(1.05rem,2.5vw,2rem)] font-black uppercase leading-[1.08] tracking-tight wdth-condensed">{lastName(main.b_name)}<FighterNickname id={main.b_id} className="mt-1 text-xs normal-case tracking-normal" /></p>
                  <span className="mx-auto mt-3 block h-0.5 w-12 rounded-full bg-side-b" />
                </div>
              </div>
              
              <FeaturedEventContext summary={e} />
            </>
          ) : (
            <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-line p-6 text-center">
              <Icon name="calendar" size={25} className="text-faint" />
              <p className="mt-3 text-sm font-semibold text-text">Confronto principal a confirmar</p>
              <p className="mt-1 text-xs text-muted">O calendário será atualizado quando houver confirmação.</p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

/** Lista compacta dos demais eventos anunciados, em ordem de data. */
export function UpcomingList({ events }: { events: EventSummary[] }) {
  const month = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
  return (
    <section aria-labelledby="proximos" className="mt-9">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="corner-eyebrow text-faint">Na sequência</p>
          <h2 id="proximos" className="corner-title mt-1 text-xl font-extrabold sm:text-2xl">Próximos eventos</h2>
        </div>
        <TextLink to="/eventos">Agenda completa</TextLink>
      </div>
      {events.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface/50 px-5 py-4 text-sm text-muted">Nenhum outro evento anunciado por enquanto.</div>
      ) : (
        <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {events.slice(0, 3).map((e) => {
            const d = e.date ? new Date(`${e.date}T00:00:00Z`) : null;
            return (
              <li key={e.id} className="min-w-0">
                <Link to={`/eventos/${e.id}`}
                  className="corner-interactive-surface group flex h-full min-h-24 items-center gap-4 rounded-2xl border border-line bg-surface px-4 py-4 hover:bg-raised/60 sm:px-5">
                  <span className="flex w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-line-soft bg-raised/60 py-2 text-center">
                    <span className="num text-2xl font-black leading-none text-text">{d ? d.getUTCDate() : "—"}</span>
                    <span className="mt-1 text-2xs font-semibold uppercase text-faint">{d ? month.format(d).replace(".", "") : "S/D"}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-extrabold leading-snug text-text">{e.name}</span>
                    <UpcomingSecondary e={e} />
                  </span>
                  <Icon name="chevronRight" size={18} className="shrink-0 text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      {events.length > 3 && <p className="mt-3 text-xs text-muted num">Mais {events.length - 3} {events.length - 3 === 1 ? "evento" : "eventos"} no calendário completo.</p>}
    </section>
  );
}

function UpcomingSecondary({ e }: { e: EventSummary }) {
  if (!e.main) return <span className="block text-xs text-muted">Card a confirmar</span>;
  return <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-snug text-muted">
    <FighterIdentity id={e.main.a_id} name={e.main.a_name} />
    <span className="shrink-0 text-faint">×</span>
    <FighterIdentity id={e.main.b_id} name={e.main.b_name} />
  </span>;
}

/** A compact utility rail, without repeating the calendar destination above. */
export function QuickAccess() {
  const links = [
    { to: "/comparar", title: "Comparar lutadores", detail: "Fight IQ", icon: "swap" as const },
    { to: "/laboratorio", title: "Explorar estatísticas", detail: "Data Lab", icon: "chart" as const },
  ];
  return (
    <nav aria-label="Ferramentas de análise" className="container-page py-5 sm:py-7">
      <ul className="grid gap-2 sm:grid-cols-2">
        {links.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              className="corner-interactive-surface group flex min-h-14 items-center gap-3 rounded-xl border border-line-soft bg-surface/65 px-4 py-3 hover:border-accent/35 hover:bg-raised/60"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-raised text-muted">
                <Icon name={item.icon} size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold uppercase tracking-wide text-faint">{item.detail}</span>
                <span className="block text-sm font-bold text-text">{item.title}</span>
              </span>
              <Icon name="chevronRight" size={17} className="shrink-0 text-faint transition-colors group-hover:text-accent" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function FeaturedCard({ summary, recent, upcoming }: { summary: EventSummary; recent: EventSummary[]; upcoming: EventSummary[] }) {
  const event = useEventAutoRefresh(summary.id);
  if (event.status !== "ready") return <div className="container-page mt-10">{event.status === "loading" && <PageSkeleton />}<UpcomingList events={upcoming} /></div>;
  return (
    <div className="container-page mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
      <div className="min-w-0">
        <LiveOverview event={event.data} />
        <EventCard event={event.data} />
        <UpcomingList events={upcoming} />
        {recent.length > 0 && <RecentResults events={recent} />}
      </div>
      <aside className="min-w-0">
        <CardInsights event={event.data} />
      </aside>
    </div>
  );
}

export function EventCard({ event }: { event: FightEvent }) {
  const schedule = event.status === "upcoming" ? eventSchedule(event.name, event.date) : null;
  const highlighted = event.bouts.slice(0, 3);
  const remaining = event.bouts.slice(3);
  return (
    <section aria-labelledby="card" className="mt-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="corner-eyebrow text-accent">FIGHT CARD / DESTAQUES</p>
          <h2 id="card" className="corner-title mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            {event.status === "upcoming" ? "Confrontos para acompanhar" : "Duelos em destaque"}
          </h2>
          <p className="mt-2 text-sm text-muted">Consulte a simulação de cada luta aqui mesmo. Abra os indicadores completos apenas quando quiser.</p>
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
            return (
              <article key={bout.id}
                className="corner-interactive-surface corner-surface group flex min-w-0 flex-col justify-between rounded-2xl border border-line p-4 hover:bg-raised/70 sm:p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-2xs font-bold uppercase tracking-[0.12em] text-faint">
                    <span>{index === 0 ? "Luta principal" : index === 1 ? "Co-main event" : "Luta " + (index + 1)}</span>
                    {bout.title_fight && <span className="text-accent">Cinturão</span>}
                  </div>
                  <div className="mt-6 space-y-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <FighterPhoto id={bout.a_id} name={bout.a_name} />
                      <span className="min-w-0 flex-1 break-words text-[clamp(1rem,1.7vw,1.3rem)] font-black leading-[1.15] text-text wdth-condensed"><FighterIdentity id={bout.a_id} name={bout.a_name} /></span>
                      <span aria-hidden="true" className="h-6 w-0.5 shrink-0 rounded-full bg-side-a" />
                    </div>
                    <p className="pl-12 text-2xs font-bold uppercase tracking-[.15em] text-faint">contra</p>
                    <div className="flex min-w-0 items-center gap-3">
                      <FighterPhoto id={bout.b_id} name={bout.b_name} />
                      <span className="min-w-0 flex-1 break-words text-[clamp(1rem,1.7vw,1.3rem)] font-black leading-[1.15] text-text wdth-condensed"><FighterIdentity id={bout.b_id} name={bout.b_name} /></span>
                      <span aria-hidden="true" className="h-6 w-0.5 shrink-0 rounded-full bg-side-b" />
                    </div>
                  </div>
                  <p className="mt-5 text-xs font-medium text-muted">{weightClass(bout.weight_class)}</p>
                </div>
                <div className="mt-5 border-t border-line-soft pt-3">
                  {canAnalyze ? (
                    <InlineFightIQ aId={bout.a_id!} bId={bout.b_id!}
                      aName={bout.a_name} bName={bout.b_name} variant="card" />
                  ) : (
                    <Link to={`/eventos/${event.id}`}
                      className="inline-flex min-h-10 items-center gap-1.5 text-xs font-bold text-muted hover:text-accent">
                      Ver card do evento <Icon name="chevronRight" size={15} />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : <p className="rounded-xl border border-line p-6 text-sm text-muted">Card a confirmar.</p>}
      {remaining.length > 0 && (
        <div className="mt-5 rounded-2xl border border-line bg-surface/55 p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <h3 className="text-sm font-extrabold text-text">Demais confrontos do card</h3>
            <span className="text-xs text-muted">{remaining.length} lutas</span>
          </div>
          <ul className="divide-y divide-line-soft">
            {remaining.map((bout) => {
              const canAnalyze = !!bout.a_id && !!bout.b_id;
              return (
                <li key={bout.id} className="min-w-0 px-2 py-3">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0 break-words text-sm font-semibold text-text">{bout.a_name} <span className="text-faint">×</span> {bout.b_name}</span>
                    <span className="text-xs text-muted">{weightClass(bout.weight_class)}</span>
                  </div>
                  <div className="mt-2">
                    {canAnalyze ? (
                      <InlineFightIQ aId={bout.a_id!} bId={bout.b_id!}
                        aName={bout.a_name} bName={bout.b_name} variant="row" />
                    ) : (
                      <Link to={`/eventos/${event.id}`}
                        aria-label={`Ver card: ${bout.a_name} contra ${bout.b_name}`}
                        className="inline-flex min-h-10 items-center gap-1 text-xs font-bold text-muted hover:text-accent">
                        Ver no card <Icon name="chevronRight" size={15} />
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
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

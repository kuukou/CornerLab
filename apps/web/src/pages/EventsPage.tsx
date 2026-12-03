import { useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "@/data/api";
import type { Bout, EventSummary } from "@/data/schema";
import { useData } from "@/data/useData";
import { daysUntil, fmt, method, weightClass } from "@/lib/format";
import { FighterLink } from "@/components/fighter/FighterLink";
import { EmptyState, PageSkeleton, SectionHeader } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { NoData } from "./HomePage";

function EventRow({ e }: { e: EventSummary }) {
  const main = e.main;
  const d = e.status === "upcoming" ? daysUntil(e.date) : null;
  return (
    <li className="border-b border-line-soft">
      <Link
        to={`/eventos/${e.id}`}
        className="grid gap-1 py-5 transition-colors hover:bg-hover sm:grid-cols-[9rem_1fr_auto] sm:items-baseline sm:gap-6 sm:px-2"
      >
        <span className="text-sm text-muted num">{fmt.date(e.date)}</span>
        <span className="min-w-0">
          <span className="block text-md font-semibold">{e.name}</span>
          <span className="mt-0.5 block text-sm text-muted">
            {main ? `${main.a_name} vs ${main.b_name}` : "Card a definir"}
            {e.location && <span className="text-faint">, {e.location}</span>}
          </span>
        </span>
        <span className="text-sm text-faint num">
          {d != null && d >= 0 ? (d === 0 ? "Hoje" : `Em ${d} dias`) : `${e.bout_count} lutas`}
        </span>
      </Link>
    </li>
  );
}

const PAGE = 30;

export function EventsPage() {
  const state = useData(api.events, "events");
  const [shown, setShown] = useState(PAGE);
  const [year, setYear] = useState("");
  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") return <NoData />;

  const upcoming = state.data
    .filter((e) => e.status === "upcoming")
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const completedAll = state.data.filter((e) => e.status === "completed");
  const years = [...new Set(completedAll.map((e) => e.date?.slice(0, 4)).filter((y): y is string => !!y))];
  const completed = year ? completedAll.filter((e) => e.date?.startsWith(year)) : completedAll;

  return (
    <div className="container-page pt-12">
      <h1 className="text-4xl font-extrabold tracking-tight wdth-condensed">Eventos</h1>
      <p className="mt-2 text-muted measure">
        {completedAll.length} eventos do UFC com resultados oficiais, do mais recente ao mais antigo.
      </p>
      <section aria-labelledby="futuros" className="mt-12">
        <SectionHeader id="futuros" title="Próximos" />
        {upcoming.length ? (
          <ul className="border-t border-line">
            {upcoming.map((e) => (
              <EventRow key={e.id} e={e} />
            ))}
          </ul>
        ) : (
          <EmptyState title="Nenhum card futuro na base">
            A fonte atual traz apenas eventos já realizados. Cards anunciados entram quando houver uma fonte confiável
            para eles.
          </EmptyState>
        )}
      </section>
      <section aria-labelledby="concluidos" className="mt-16">
        <SectionHeader
          id="concluidos"
          title="Concluídos"
          action={
            <label className="flex items-center gap-2 text-sm text-muted">
              <span>Ano</span>
              <select
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  setShown(PAGE);
                }}
                className="h-9 rounded-sm border border-line bg-surface px-2 text-sm text-text focus:border-text"
              >
                <option value="">Todos</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          }
        />
        {completed.length ? (
          <>
            <ul className="border-t border-line">
              {completed.slice(0, shown).map((e) => (
                <EventRow key={e.id} e={e} />
              ))}
            </ul>
            {completed.length > shown && (
              <button
                type="button"
                onClick={() => setShown((n) => n + PAGE)}
                className="mt-6 h-10 rounded-sm border border-line px-4 text-sm font-medium transition-colors hover:bg-hover"
              >
                Mostrar mais eventos
                <span className="ml-2 text-faint num">
                  {shown} de {completed.length}
                </span>
              </button>
            )}
          </>
        ) : (
          <EmptyState title="Nenhum resultado publicado" />
        )}
      </section>
    </div>
  );
}

function ResultText({ b }: { b: Bout }) {
  const r = b.result;
  if (!r) return null;
  const winner = r.winner_id === b.a_id ? b.a_name : r.winner_id === b.b_id ? b.b_name : null;
  return (
    <span className="text-sm text-muted">
      {winner ? <span className="text-text">{winner}</span> : r.outcome === "draw" ? "Empate" : "Sem resultado"}
      {r.method && <>, {method(r.method).toLowerCase()}</>}
      {r.method_detail && <span className="text-faint"> ({r.method_detail})</span>}
      {r.round && <span className="num">, R{r.round} {r.time}</span>}
    </span>
  );
}

export function EventPage() {
  const { id = "" } = useParams();
  const state = useData(() => api.event(id), `event-${id}`);
  if (state.status === "loading") return <PageSkeleton />;
  const e = state.status === "ready" ? state.data : null;
  if (!e)
    return (
      <div className="container-page pt-16">
        <EmptyState title="Evento não encontrado" action={<Link to="/eventos" className="text-sm font-medium underline underline-offset-4">Ver todos os eventos</Link>} />
      </div>
    );

  return (
    <div className="container-page pt-12">
      <nav aria-label="Trilha" className="mb-6 text-sm text-faint">
        <Link to="/eventos" className="hover:text-text">Eventos</Link>
        <span className="mx-2" aria-hidden="true">/</span>
        <span className="text-muted">{e.name}</span>
      </nav>
      <h1 className="text-4xl font-extrabold tracking-tight wdth-condensed sm:text-5xl">{e.name}</h1>
      <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-muted">
        <span className="first-letter:uppercase">{fmt.dateLong(e.date)}</span>
        {e.location && <span>{e.location}</span>}
        <span>{e.status === "upcoming" ? "Agendado" : "Concluído"}</span>
      </p>

      <ol className="mt-12 border-t border-line">
        {e.bouts.map((b, i) => (
          <li key={b.id} className="grid gap-3 border-b border-line-soft py-5 sm:grid-cols-[9rem_1fr_auto] sm:items-center sm:gap-6 sm:px-2">
            <span className="text-xs text-faint">
              {i === 0 ? "Luta principal" : weightClass(b.weight_class)}
              {i === 0 && <span className="block">{weightClass(b.weight_class)}</span>}
              {b.title_fight && (
                <span className="mt-1 flex items-center gap-1 text-accent">
                  <Icon name="belt" size={14} /> Cinturão
                </span>
              )}
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-baseline gap-x-3 text-md font-semibold">
                <FighterLink id={b.a_id}>{b.a_name}</FighterLink>
                <span className="text-xs font-normal text-faint">vs</span>
                <FighterLink id={b.b_id}>{b.b_name}</FighterLink>
              </span>
              <ResultText b={b} />
            </span>
            <Link to={`/comparar?a=${b.a_id}&b=${b.b_id}`} className="inline-flex h-9 w-fit items-center rounded-sm border border-line px-3 text-sm font-medium transition-colors hover:bg-hover">
              Comparar
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-xs text-faint">
        Em lutas concluídas, a fonte lista o vencedor primeiro. Coletado em {fmt.date(e.provenance.collected_at.slice(0, 10))}.
      </p>
    </div>
  );
}

import { useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "@/data/api";
import type { Bout, EventSummary } from "@/data/schema";
import { useData } from "@/data/useData";
import { daysUntil, fmt } from "@/lib/format";
import { BoutRow } from "@/components/fight/BoutRow";
import { ChipGroup, EmptyState, PageSkeleton, SectionHeader } from "@/components/ui/primitives";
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
            {main ? `${main.a_name} vs ${main.b_name}` : <span className="text-faint">Card a definir</span>}
            {e.location && <span className="text-faint">, {e.location}</span>}
          </span>
        </span>
        <span className="text-sm text-faint num">
          {d != null && d >= 0
            ? `${d === 0 ? "Hoje" : `Em ${d} dias`}${e.bout_count ? `, ${e.bout_count} lutas` : ""}`
            : `${e.bout_count} lutas`}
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
        {upcoming.length} eventos anunciados e {completedAll.length} já realizados, com resultados oficiais.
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
          <EmptyState title="Nenhum evento anunciado no momento">
            Os cards anunciados são atualizados duas vezes por dia.
          </EmptyState>
        )}
      </section>
      <section aria-labelledby="concluidos" className="mt-16">
        <SectionHeader
          id="concluidos"
          title="Concluídos"
        />
        <div className="mb-4">
          <ChipGroup
            label="Filtrar por ano"
            value={year}
            onChange={(y) => {
              setYear(y);
              setShown(PAGE);
            }}
            options={[
              { value: "", label: "Todos", count: completedAll.length },
              ...years.map((y) => ({
                value: y,
                label: y,
                count: completedAll.filter((e) => e.date?.startsWith(y)).length,
              })),
            ]}
          />
        </div>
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
                className="press mt-6 h-10 rounded-sm border border-line px-4 text-sm font-medium hover:border-faint hover:bg-hover"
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

      {e.bouts.length === 0 && (
        <div className="mt-12">
          <EmptyState title="Card ainda não anunciado">
            O evento já está no calendário, mas nenhuma luta foi confirmada. As lutas aparecem aqui assim que forem
            anunciadas, com a análise de cada uma.
          </EmptyState>
        </div>
      )}
      {segments(e.bouts).map(([segment, bouts]) => (
        <section key={segment ?? "card"} className="mt-12">
          {segment && <h2 className="mb-3 text-sm font-semibold text-muted">{segmentLabel(segment)}</h2>}
          <ol className="border-t border-line">
            {bouts.map((b) => (
              <BoutRow key={b.id} bout={b} label={b.order === 0 ? "Luta principal" : undefined} />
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

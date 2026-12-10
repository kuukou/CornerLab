import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { api } from "@/data/api";
import type { FightEvent } from "@/data/schema";
import { useData } from "@/data/useData";
import { eventSchedule, brtTime } from "@/data/eventTiming";
import { useWatchlist } from "@/lib/watchlist";
import { upcomingForWatched } from "@/lib/watchlistSelectors";
import { fmt } from "@/lib/format";

const MAX_CARDS = 12;

/** In-app reminders, scoped to the active watchlist (guest or logged-in user).
 * No cross-account requests or browser push permission are required.
 */
export function FavoriteAlerts() {
  const watched = useWatchlist();
  const events = useData(api.events, "favorites-home-events");
  const [state, setState] = useState<{ key: string; cards: FightEvent[]; failed: number }>({
    key: "", cards: [], failed: 0,
  });
  const ids = watched.join(",");
  const shortlist = useMemo(() => events.status === "ready"
    ? events.data.filter((e) => e.status === "upcoming")
      .slice().sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
      .slice(0, MAX_CARDS)
    : [], [events]);
  const key = ids + "|" + shortlist.map((e) => e.id).join(",");

  useEffect(() => {
    if (!ids || events.status !== "ready") return;
    let active = true;
    Promise.allSettled(shortlist.map((e) => api.event(e.id))).then((results) => {
      if (!active) return;
      setState({
        key,
        cards: results.flatMap((r) => r.status === "fulfilled" ? [r.value] : []),
        failed: results.filter((r) => r.status === "rejected").length,
      });
    });
    return () => { active = false; };
  // shortlist is derived from the event ids key, not each render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ids, events.status]);

  if (!watched.length) return null;
  const ready = events.status === "ready" && state.key === key;
  const matches = ready ? upcomingForWatched(state.cards, watched) : [];
  const latest = matches.slice(0, 3);

  return (
    <section className="container-page mt-10" aria-labelledby="favoritos-aviso">
      <div className="corner-reveal corner-reveal-delay rounded-2xl border border-accent/25 bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="favoritos-aviso" className="corner-title text-lg font-extrabold">Seus lutadores acompanhados</h2>
          <Link to="/watchlist" className="text-sm font-semibold text-accent underline underline-offset-4">Minha Watchlist</Link>
        </div>
        <p className="mt-1 text-xs text-muted">Veja aqui as próximas lutas dos seus favoritos. Os cards podem mudar.</p>
        {events.status === "error" ? <p className="mt-3 text-sm text-muted">Calendário indisponível; seus favoritos continuam salvos.</p> :
          !ready ? <p className="mt-3 text-sm text-muted">Verificando os próximos cards de {watched.length} favoritos…</p> :
          !latest.length ? <p className="mt-3 text-sm text-muted">Nenhuma luta dos favoritos nos próximos {shortlist.length} eventos consultados.{state.failed ? " Alguns cards não responderam." : ""}</p> :
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((item) => {
              const schedule = eventSchedule(item.eventName, item.date);
              const fighterBout = state.cards.find((e) => e.id === item.eventId)?.bouts.find((bout) => bout.a_id === item.fighterId || bout.b_id === item.fighterId);
              const fighterName = fighterBout?.a_id === item.fighterId ? fighterBout.a_name : fighterBout?.b_name ?? "Seu favorito";
              return <li key={item.eventId + ":" + item.fighterId} className="corner-lift corner-list-item rounded-xl border border-line bg-bg p-4">
                <p className="corner-eyebrow text-accent">No seu radar</p>
                <p className="mt-2 text-sm font-bold leading-snug">{fighterName} × {item.opponentName || "Adversário a definir"}</p>
                <p className="mt-1 text-xs text-muted">{item.eventName} · {item.date ? fmt.date(item.date) : "Data a confirmar"}</p>
                {schedule && <p className="mt-1 text-xs text-muted">Início do evento: {brtTime(schedule.eventStartUtc)} (Brasília). Horário da luta é estimado.</p>}
                <Link className="mt-3 inline-block text-xs font-semibold underline underline-offset-4" to={"/eventos/" + item.eventId}>Ver card</Link>
              </li>;
            })}
          </ul>}
        {matches.length > latest.length && <p className="mt-2 text-xs text-muted">E mais {matches.length - latest.length} confronto(s) na Watchlist.</p>}
        {state.failed > 0 && <p className="mt-2 text-xs text-faint">Alguns cards não puderam ser consultados.</p>}
      </div>
    </section>
  );
}
